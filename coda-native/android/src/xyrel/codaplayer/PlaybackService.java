package xyrel.codaplayer;

import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.util.Log;

/** Tells Android that music plays, so that it leaves the app running. {@link Playback} does the playing. */
public final class PlaybackService extends Service {
    static final String PLAY = "play";
    static final String PAUSE = "pause";
    static final String NEXT = "next";
    static final String PREVIOUS = "previous";
    static final String DISMISS = "dismiss";

    private static PlaybackService running;
    private boolean inFront;

    static void start(Context app) {
        if (running != null && running.inFront) return;
        try {
            app.startForegroundService(new Intent(app, PlaybackService.class));
        } catch (RuntimeException e) {
            // Not from the background, unless the user asked: the music plays on while Android lets it
            Log.w(Playback.TAG, "service: " + e);
        }
    }

    /** Paused: Android may take the app's memory, and the user can swipe the notification away. */
    static void rest() {
        if (running == null || !running.inFront) return;
        running.inFront = false;
        running.stopForeground(STOP_FOREGROUND_DETACH);
    }

    static void stop(Context app) {
        if (running != null) running.stopForeground(STOP_FOREGROUND_REMOVE);
        app.stopService(new Intent(app, PlaybackService.class));
    }

    @Override
    public void onCreate() {
        running = this;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        Playback playback = Playback.get(this, 0);
        // Android wants this of every start, even one that ends it
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                    Controls.NOTIFICATION,
                    playback.notification(),
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(Controls.NOTIFICATION, playback.notification());
        }
        inFront = true;
        String action = intent == null ? null : intent.getAction();
        if (action != null) {
            switch (action) {
                case PLAY:
                    playback.play();
                    break;
                case PAUSE:
                    playback.pause();
                    break;
                case NEXT:
                    playback.next();
                    break;
                case PREVIOUS:
                    playback.previous();
                    break;
                case DISMISS:
                    playback.dismiss();
                    break;
                default:
                    break;
            }
        }
        playback.refresh();
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        running = null;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
