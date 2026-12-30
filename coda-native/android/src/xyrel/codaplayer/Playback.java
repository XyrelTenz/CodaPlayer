package xyrel.codaplayer;

import android.app.Activity;
import android.app.Application;
import android.app.Notification;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Random;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The phone's player. It is apart from the app's screen, which Android closes with everything in it
 * when the user swipes the app away, so that music plays on. While there is a screen, that decides
 * what plays; without one, this goes through the queue it was given by itself.
 */
public final class Playback {
    static final String TAG = "CodaPlayback";
    private static final int COVER_SIZE = 512;
    private static final int MAX_COVER_BYTES = 8 * 1024 * 1024;
    /** Songs in a row that cannot be played before it stops trying, with nobody there to see. */
    private static final int MAX_FAILURES = 3;
    /**
     * A stream that has not started by now is likely refused: Android asks for it again for half a
     * minute before it says so. Another one is found sooner.
     */
    private static final long START_WITHIN_MS = 7000;
    /** Paused this long without a screen, it is over. */
    private static final long FORGET_AFTER_MS = 10 * 60 * 1000;
    /** Further into a song than this, "previous" goes to its start. */
    private static final int RESTART_AFTER_MS = 3000;

    private static Playback instance;

    /** Tells the screen what was asked for elsewhere: "play", "pause", "next", "previous", "seek:12.5". */
    static native void tell(String command);

    /** Where a song streams from, as JSON, or null. Takes as long as the network does. */
    static native String resolve(String track, boolean failed);

    /** Everything the native side asks for comes here. */
    public static String call(Context context, String what, String argument) {
        Playback playback = get(context, 1);
        try {
            return playback.handle(what, argument);
        } catch (JSONException e) {
            Log.w(TAG, what + ": " + e);
            return playback.snapshot();
        }
    }

    /** `screens`: how many are open if this is the first that is asked of it. */
    static synchronized Playback get(Context context, int screens) {
        if (instance == null) {
            instance = new Playback((Application) context.getApplicationContext(), screens);
        }
        return instance;
    }

    private final Application app;
    private final AudioManager audio;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService network = Executors.newCachedThreadPool();
    private final PowerManager.WakeLock wakeLock;
    private final WifiManager.WifiLock wifiLock;
    private final AudioAttributes attributes =
            new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build();
    private final AudioFocusRequest focus;
    private final Random random = new Random();
    private final Controls controls;

    private MediaPlayer player;
    /** Tells the answers to the last request from late ones to those before it. */
    private int run;
    private boolean prepared;
    private boolean buffering;
    private boolean ended;
    private boolean wantsPlay;
    private int seekWhenReady;
    private float volume = 1;
    private String error;
    /** The song whose stream did not start in time. Its next one gets all the time it needs. */
    private String tooSlow;
    private boolean hasFocus;
    private boolean resumesWithFocus;
    private boolean hearsUnplugging;

    private JSONArray queue = new JSONArray();
    private int index = -1;
    private boolean sessionPlays;
    private boolean shuffle;
    private String repeat = "off";
    private boolean autoplay;
    private int shuffled = -1;
    private long sleepAt;

    private int activities;
    /** Whether the app's screen is there and decides what plays. */
    private boolean hasScreen;
    private boolean triedAgain;
    private int failures;
    /** What was started without a screen, for the next one to know. */
    private JSONArray startedAlone = new JSONArray();

    private String coverUrl;
    private Bitmap cover;

    private final Runnable forget = this::end;
    private final Runnable sleep = this::pause;

    private final BroadcastReceiver unplugged =
            new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    pause();
                }
            };

    private Playback(Application app, int screens) {
        this.app = app;
        activities = screens;
        audio = app.getSystemService(AudioManager.class);
        wakeLock =
                app.getSystemService(PowerManager.class)
                        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "codaplayer:playback");
        wakeLock.setReferenceCounted(false);
        wifiLock =
                app.getSystemService(WifiManager.class)
                        .createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "codaplayer:playback");
        wifiLock.setReferenceCounted(false);
        focus =
                new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                        .setAudioAttributes(attributes)
                        .setOnAudioFocusChangeListener(this::focusChanged, main)
                        .build();
        controls = new Controls(app, this, main);
        app.registerActivityLifecycleCallbacks(new Screens());
    }

    private synchronized String handle(String what, String argument) throws JSONException {
        switch (what) {
            case "load":
                JSONObject song = new JSONObject(argument);
                volume = (float) song.optDouble("volume", 1);
                load(song.getString("url"), (int) (song.optDouble("startAt", 0) * 1000));
                break;
            case "pause":
                setPaused(Boolean.parseBoolean(argument));
                break;
            case "seek":
                seek((int) (Double.parseDouble(argument) * 1000));
                break;
            case "volume":
                volume = Float.parseFloat(argument);
                if (player != null) player.setVolume(volume, volume);
                break;
            case "stop":
                end();
                break;
            case "session":
                setSession(new JSONObject(argument));
                break;
            case "attach":
                return attach();
            default:
                break;
        }
        return snapshot();
    }

    // What plays

    private void load(String url, int startAt) {
        release();
        ended = false;
        error = null;
        wantsPlay = true;
        seekWhenReady = startAt;
        // Picked files are known to the app's own player only
        if (!url.startsWith("http")) {
            wantsPlay = false;
            return;
        }
        int asked = ++run;
        MediaPlayer next = new MediaPlayer();
        player = next;
        buffering = true;
        next.setAudioAttributes(attributes);
        next.setWakeMode(app, PowerManager.PARTIAL_WAKE_LOCK);
        next.setVolume(volume, volume);
        next.setOnPreparedListener(p -> ready(asked));
        next.setOnInfoListener(
                (p, info, extra) -> {
                    synchronized (this) {
                        if (asked != run) return true;
                        if (info == MediaPlayer.MEDIA_INFO_BUFFERING_START) buffering = true;
                        else if (info == MediaPlayer.MEDIA_INFO_BUFFERING_END) buffering = false;
                        else return true;
                    }
                    controls.update();
                    return true;
                });
        next.setOnCompletionListener(p -> finished(asked));
        next.setOnErrorListener(
                (p, kind, extra) -> {
                    failed(asked, "Player error " + kind + " (" + extra + ")");
                    return true;
                });
        try {
            next.setDataSource(app, Uri.parse(url));
            next.prepareAsync();
        } catch (Exception e) {
            main.post(() -> failed(asked, String.valueOf(e.getMessage())));
        }
        if (!playingId().equals(tooSlow)) {
            main.postDelayed(() -> giveUpWaiting(asked), START_WITHIN_MS);
        }
        playingChanged();
    }

    private synchronized void giveUpWaiting(int asked) {
        if (asked != run || prepared || error != null) return;
        String song = playingId();
        failed(asked, "Not started in time");
        tooSlow = song;
    }

    private void ready(int asked) {
        synchronized (this) {
            if (asked != run || player == null) return;
            prepared = true;
            buffering = false;
            triedAgain = false;
            tooSlow = null;
            failures = 0;
            if (seekWhenReady > 0) player.seekTo(seekWhenReady, MediaPlayer.SEEK_CLOSEST);
            if (wantsPlay) player.start();
            if (!hasScreen) lookAhead();
        }
        playingChanged();
    }

    private synchronized void finished(int asked) {
        if (asked != run) return;
        ended = true;
        if (!hasScreen) advance();
    }

    private synchronized void failed(int asked, String reason) {
        if (asked != run) return;
        Log.w(TAG, reason);
        int at = position();
        error = reason;
        tooSlow = null;
        // A screen asks for the state, and tries another stream itself
        if (hasScreen) return;
        if (!triedAgain) {
            triedAgain = true;
            playAt(index, at, true);
        } else if (++failures < MAX_FAILURES) {
            triedAgain = false;
            advance();
        } else {
            end();
        }
    }

    private void release() {
        ++run;
        prepared = false;
        buffering = false;
        if (player != null) player.release();
        player = null;
    }

    private void setPaused(boolean paused) {
        wantsPlay = !paused && player != null;
        if (paused) resumesWithFocus = false;
        if (prepared && error == null) {
            if (paused) {
                if (player.isPlaying()) player.pause();
            } else {
                ended = false;
                player.start();
            }
        }
        playingChanged();
    }

    private void seek(int to) {
        ended = false;
        if (prepared && error == null) player.seekTo(to, MediaPlayer.SEEK_CLOSEST);
        else seekWhenReady = to;
        controls.update();
    }

    /** Lets go of everything: the song, the notification and what keeps the phone awake. */
    synchronized void end() {
        release();
        wantsPlay = false;
        sessionPlays = false;
        ended = false;
        error = null;
        sleepAt = 0;
        main.removeCallbacks(sleep);
        queue = new JSONArray();
        index = -1;
        playingChanged();
    }

    // Without a screen

    private void advance() {
        if (repeat.equals("one")) {
            playAt(index, 0, false);
            return;
        }
        int next = nextIndex();
        boolean wraps = !shuffle && next <= index;
        if (next < 0 || (wraps && !repeat.equals("all") && !autoplay)) {
            setPaused(true);
            return;
        }
        playAt(next, 0, false);
    }

    /** Decided ahead, so that the song it is can be looked up in time. */
    private int nextIndex() {
        int size = queue.length();
        if (size == 0) return -1;
        if (!shuffle || size < 2) return (index + 1) % size;
        if (shuffled < 0 || shuffled == index || shuffled >= size) {
            shuffled = (index + 1 + random.nextInt(size - 1)) % size;
        }
        return shuffled;
    }

    private void playAt(int at, int startAt, boolean again) {
        JSONObject track = queue.optJSONObject(at);
        if (track == null || track.optBoolean("isLocal")) {
            end();
            return;
        }
        release();
        int asked = run;
        if (at != index || ended) startedAlone.put(track.optString("id"));
        index = at;
        ended = false;
        error = null;
        wantsPlay = true;
        seekWhenReady = startAt;
        playingChanged();
        String song = track.toString();
        network.execute(
                () -> {
                    String found = resolve(song, again);
                    main.post(() -> found(asked, found, startAt));
                });
    }

    private synchronized void found(int asked, String stream, int startAt) {
        if (asked != run) return;
        boolean plays = wantsPlay;
        try {
            if (stream == null) throw new JSONException("nothing found");
            JSONObject found = new JSONObject(stream);
            JSONObject track = queue.optJSONObject(index);
            if (track != null && found.has("artworkUrl")) {
                if (track.isNull("artworkUrl")) track.put("artworkUrl", found.get("artworkUrl"));
            }
            load(found.getString("directUrl"), startAt);
            if (!plays) setPaused(true);
        } catch (JSONException e) {
            triedAgain = true;
            failed(asked, "Not found: " + e.getMessage());
        }
    }

    /** Looks the next song up while this one plays: what is found is kept on the native side. */
    private void lookAhead() {
        if (repeat.equals("one")) return;
        JSONObject next = queue.optJSONObject(nextIndex());
        if (next == null || next.optBoolean("isLocal")) return;
        String song = next.toString();
        network.execute(() -> resolve(song, false));
    }

    // The screen

    private synchronized void setSession(JSONObject session) throws JSONException {
        String before = playingId();
        if (session.has("queue")) queue = session.getJSONArray("queue");
        index = session.optInt("index", index);
        if (!playingId().equals(before)) {
            // Its stream is still looked for: until then the last song's must not pass for it
            release();
            seekWhenReady = 0;
            ended = false;
            error = null;
        }
        sessionPlays = session.optBoolean("playing");
        shuffle = session.optBoolean("shuffle");
        repeat = session.optString("repeat", "off");
        autoplay = session.optBoolean("autoplay");
        sleepAt = session.optLong("sleepAt");
        playingChanged();
    }

    private String playingId() {
        JSONObject track = track();
        return track == null ? "" : track.optString("id");
    }

    /** A screen opened. Gives it what plays, or "" when nothing does. */
    private String attach() throws JSONException {
        hasScreen = true;
        main.removeCallbacks(forget);
        main.removeCallbacks(sleep);
        if (index < 0 || (player == null && !wantsPlay)) return "";
        sessionPlays = wantsPlay;
        JSONObject session = new JSONObject();
        session.put("queue", queue);
        session.put("index", index);
        session.put("shuffle", shuffle);
        session.put("repeat", repeat);
        session.put("autoplay", autoplay);
        session.put("sleepAt", sleepAt);
        session.put("started", startedAlone);
        session.put("state", new JSONObject(snapshot()));
        startedAlone = new JSONArray();
        return session.toString();
    }

    synchronized void screenClosed() {
        if (!hasScreen) return;
        hasScreen = false;
        // The screen counted it down until now
        long toSleep = sleepAt - System.currentTimeMillis();
        if (toSleep > 0) main.postDelayed(sleep, toSleep);
        if (!isPlaying()) {
            end();
        } else if (ended) {
            advance();
        } else if (player == null || error != null) {
            // The screen was still looking for the song
            playAt(index, 0, error != null);
        } else if (prepared) {
            lookAhead();
        }
    }

    private final class Screens implements Application.ActivityLifecycleCallbacks {
        @Override
        public void onActivityCreated(Activity activity, Bundle state) {
            ++activities;
        }

        @Override
        public void onActivityDestroyed(Activity activity) {
            --activities;
            // Turned, or made anew for another reason, it takes everything along
            if (activities <= 0 && !activity.isChangingConfigurations()) screenClosed();
        }

        @Override
        public void onActivityStarted(Activity activity) {}

        @Override
        public void onActivityResumed(Activity activity) {}

        @Override
        public void onActivityPaused(Activity activity) {}

        @Override
        public void onActivityStopped(Activity activity) {}

        @Override
        public void onActivitySaveInstanceState(Activity activity, Bundle state) {}
    }

    // From the notification, the lock screen and headsets

    synchronized void play() {
        sessionPlays = true;
        if (hasScreen) tell("play");
        if (player != null) setPaused(false);
        else if (!hasScreen && index >= 0) playAt(index, 0, false);
    }

    synchronized void pause() {
        sessionPlays = false;
        if (hasScreen) tell("pause");
        setPaused(true);
    }

    synchronized void next() {
        if (hasScreen) tell("next");
        else if (nextIndex() >= 0) playAt(nextIndex(), 0, false);
    }

    synchronized void previous() {
        if (hasScreen) tell("previous");
        else if (position() > RESTART_AFTER_MS || index <= 0) seek(0);
        else playAt(index - 1, 0, false);
    }

    synchronized void seekFromControls(long to) {
        if (hasScreen) tell("seek:" + to / 1000.0);
        else seek((int) to);
    }

    /** The notification of a paused song was swiped away. */
    synchronized void dismiss() {
        if (hasScreen) tell("pause");
        end();
    }

    Notification notification() {
        return controls.notification();
    }

    void refresh() {
        controls.update();
    }

    private synchronized void focusChanged(int change) {
        if (change == AudioManager.AUDIOFOCUS_GAIN) {
            if (resumesWithFocus) play();
            resumesWithFocus = false;
        } else if (change == AudioManager.AUDIOFOCUS_LOSS) {
            hasFocus = false;
            pause();
        } else if (change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT && wantsPlay) {
            pause();
            resumesWithFocus = true;
        }
    }

    // What everyone else sees

    /** Whether there is, or is about to be, sound: between two songs as well. */
    synchronized boolean isPlaying() {
        return hasScreen ? sessionPlays : wantsPlay;
    }

    synchronized boolean hasSong() {
        return index >= 0;
    }

    synchronized boolean isBuffering() {
        JSONObject track = track();
        // Files on the phone play elsewhere
        if (track != null && track.optBoolean("isLocal")) return false;
        return isPlaying() && (!prepared || buffering);
    }

    synchronized JSONObject track() {
        return queue.optJSONObject(index);
    }

    /** In milliseconds. */
    synchronized int position() {
        return prepared && error == null ? player.getCurrentPosition() : seekWhenReady;
    }

    /** In milliseconds; 0 while it is not known. */
    synchronized int duration() {
        return prepared && error == null ? Math.max(0, player.getDuration()) : 0;
    }

    private synchronized String snapshot() {
        JSONObject state = new JSONObject();
        try {
            state.put("active", player != null);
            state.put("paused", !wantsPlay);
            state.put("currentTime", position() / 1000.0);
            state.put("duration", duration() / 1000.0);
            state.put("buffering", player != null && (!prepared || buffering));
            state.put("ended", ended);
            state.put("volume", volume);
            state.put("error", error == null ? JSONObject.NULL : error);
        } catch (JSONException e) {
            Log.w(TAG, "state: " + e);
        }
        return state.toString();
    }

    /** Takes or gives back what sound needs of the phone, and shows it in the controls. */
    private synchronized void playingChanged() {
        boolean playing = isPlaying();
        if (playing) {
            wakeLock.acquire();
            wifiLock.acquire();
            if (player != null && !hasFocus) {
                hasFocus = audio.requestAudioFocus(focus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            }
        } else {
            if (wakeLock.isHeld()) wakeLock.release();
            if (wifiLock.isHeld()) wifiLock.release();
            if (hasFocus && !resumesWithFocus && !hasSong()) {
                audio.abandonAudioFocusRequest(focus);
                hasFocus = false;
            }
        }
        if (playing != hearsUnplugging) {
            hearsUnplugging = playing;
            if (playing) {
                app.registerReceiver(
                        unplugged, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
            } else {
                app.unregisterReceiver(unplugged);
            }
        }
        main.removeCallbacks(forget);
        if (!playing && !hasScreen && hasSong()) main.postDelayed(forget, FORGET_AFTER_MS);
        controls.update();
    }

    /** The cover of what plays, or null until it is there: it then updates the controls. */
    synchronized Bitmap cover() {
        JSONObject track = track();
        String url = track == null || track.isNull("artworkUrl") ? null : track.optString("artworkUrl");
        if (url == null || !url.startsWith("http")) return null;
        if (url.equals(coverUrl)) return cover;
        coverUrl = url;
        cover = null;
        network.execute(
                () -> {
                    Bitmap found = download(url);
                    synchronized (this) {
                        if (!url.equals(coverUrl)) return;
                        cover = found;
                    }
                    if (found != null) controls.update();
                });
        return null;
    }

    private static Bitmap download(String url) {
        try {
            HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(8000);
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            try (InputStream in = connection.getInputStream()) {
                byte[] part = new byte[16 * 1024];
                for (int n = in.read(part); n >= 0; n = in.read(part)) {
                    bytes.write(part, 0, n);
                    if (bytes.size() > MAX_COVER_BYTES) return null;
                }
            } finally {
                connection.disconnect();
            }
            BitmapFactory.Options size = new BitmapFactory.Options();
            size.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(bytes.toByteArray(), 0, bytes.size(), size);
            size.inJustDecodeBounds = false;
            size.inSampleSize = Math.max(1, Math.min(size.outWidth, size.outHeight) / COVER_SIZE);
            return BitmapFactory.decodeByteArray(bytes.toByteArray(), 0, bytes.size(), size);
        } catch (Exception e) {
            Log.w(TAG, "cover: " + e);
            return null;
        }
    }
}
