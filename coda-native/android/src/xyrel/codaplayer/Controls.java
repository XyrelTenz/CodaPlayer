package xyrel.codaplayer;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Handler;
import android.os.SystemClock;
import android.util.Log;
import java.io.InputStream;
import org.json.JSONObject;

/** What Android shows of the music and lets the user do with it: the media notification, the lock screen, headsets. */
final class Controls {
    static final int NOTIFICATION = 7001;
    private static final String CHANNEL = "playback";
    private static final long ACTIONS =
            PlaybackState.ACTION_PLAY
                    | PlaybackState.ACTION_PAUSE
                    | PlaybackState.ACTION_PLAY_PAUSE
                    | PlaybackState.ACTION_STOP
                    | PlaybackState.ACTION_SKIP_TO_NEXT
                    | PlaybackState.ACTION_SKIP_TO_PREVIOUS
                    | PlaybackState.ACTION_SEEK_TO;

    private final Context app;
    private final Playback playback;
    private final Handler main;
    private final NotificationManager notifications;
    private final Runnable show = this::show;
    private MediaSession session;
    private Icon icon;

    Controls(Context app, Playback playback, Handler main) {
        this.app = app;
        this.playback = playback;
        this.main = main;
        notifications = app.getSystemService(NotificationManager.class);
        NotificationChannel channel =
                new NotificationChannel(CHANNEL, "Playback", NotificationManager.IMPORTANCE_LOW);
        channel.setShowBadge(false);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        notifications.createNotificationChannel(channel);
    }

    /** From any thread; several in one go show once. */
    void update() {
        main.removeCallbacks(show);
        main.post(show);
    }

    private void show() {
        if (!playback.hasSong()) {
            PlaybackService.stop(app);
            notifications.cancel(NOTIFICATION);
            if (session != null) session.release();
            session = null;
            return;
        }
        if (session == null) open();
        describe();
        if (playback.isPlaying()) {
            PlaybackService.start(app);
        } else {
            PlaybackService.rest();
        }
        notifications.notify(NOTIFICATION, notification());
    }

    private void open() {
        session = new MediaSession(app, "CodaPlayer");
        session.setSessionActivity(openApp());
        session.setCallback(
                new MediaSession.Callback() {
                    @Override
                    public void onPlay() {
                        playback.play();
                    }

                    @Override
                    public void onPause() {
                        playback.pause();
                    }

                    @Override
                    public void onStop() {
                        playback.pause();
                    }

                    @Override
                    public void onSkipToNext() {
                        playback.next();
                    }

                    @Override
                    public void onSkipToPrevious() {
                        playback.previous();
                    }

                    @Override
                    public void onSeekTo(long to) {
                        playback.seekFromControls(to);
                    }
                },
                main);
        session.setActive(true);
    }

    private void describe() {
        JSONObject track = playback.track();
        if (track == null) track = new JSONObject();
        long duration = playback.duration();
        if (duration == 0) duration = (long) (track.optDouble("duration", 0) * 1000);
        MediaMetadata.Builder about =
                new MediaMetadata.Builder()
                        .putString(MediaMetadata.METADATA_KEY_TITLE, track.optString("title"))
                        .putString(MediaMetadata.METADATA_KEY_ARTIST, track.optString("artist"))
                        .putString(MediaMetadata.METADATA_KEY_ALBUM, track.optString("album"))
                        .putLong(MediaMetadata.METADATA_KEY_DURATION, duration);
        Bitmap cover = playback.cover();
        if (cover != null) about.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, cover);
        session.setMetadata(about.build());

        boolean playing = playback.isPlaying();
        boolean waits = playback.isBuffering();
        int state =
                !playing
                        ? PlaybackState.STATE_PAUSED
                        : waits ? PlaybackState.STATE_BUFFERING : PlaybackState.STATE_PLAYING;
        session.setPlaybackState(
                new PlaybackState.Builder()
                        .setActions(ACTIONS)
                        .setState(
                                state,
                                playback.position(),
                                playing && !waits ? 1 : 0,
                                SystemClock.elapsedRealtime())
                        .build());
    }

    /** As it is now. Without a song, only something to end the service with. */
    Notification notification() {
        Notification.Builder builder =
                new Notification.Builder(app, CHANNEL)
                        .setSmallIcon(icon())
                        .setContentIntent(openApp())
                        .setVisibility(Notification.VISIBILITY_PUBLIC)
                        .setCategory(Notification.CATEGORY_TRANSPORT)
                        .setShowWhen(false)
                        .setOnlyAlertOnce(true);
        JSONObject track = playback.track();
        if (session == null || track == null) return builder.build();
        boolean playing = playback.isPlaying();
        return builder.setContentTitle(track.optString("title"))
                .setContentText(track.optString("artist"))
                .setLargeIcon(playback.cover())
                .setOngoing(playing)
                .setDeleteIntent(does(PlaybackService.DISMISS))
                .addAction(
                        button(
                                android.R.drawable.ic_media_previous,
                                "Previous",
                                PlaybackService.PREVIOUS))
                .addAction(
                        playing
                                ? button(
                                        android.R.drawable.ic_media_pause,
                                        "Pause",
                                        PlaybackService.PAUSE)
                                : button(
                                        android.R.drawable.ic_media_play,
                                        "Play",
                                        PlaybackService.PLAY))
                .addAction(button(android.R.drawable.ic_media_next, "Next", PlaybackService.NEXT))
                .setStyle(
                        new Notification.MediaStyle()
                                .setMediaSession(session.getSessionToken())
                                .setShowActionsInCompactView(0, 1, 2))
                .build();
    }

    private Notification.Action button(int image, String label, String action) {
        return new Notification.Action.Builder(
                        Icon.createWithResource("android", image), label, does(action))
                .build();
    }

    private PendingIntent does(String action) {
        Intent intent = new Intent(app, PlaybackService.class).setAction(action);
        return PendingIntent.getForegroundService(app, 0, intent, PendingIntent.FLAG_IMMUTABLE);
    }

    private PendingIntent openApp() {
        Intent intent = app.getPackageManager().getLaunchIntentForPackage(app.getPackageName());
        return PendingIntent.getActivity(app, 0, intent, PendingIntent.FLAG_IMMUTABLE);
    }

    private Icon icon() {
        if (icon != null) return icon;
        try (InputStream in = app.getAssets().open("playback_icon.png")) {
            icon = Icon.createWithBitmap(BitmapFactory.decodeStream(in));
        } catch (Exception e) {
            Log.w(Playback.TAG, "icon: " + e);
            icon = Icon.createWithResource("android", android.R.drawable.ic_media_play);
        }
        return icon;
    }
}
