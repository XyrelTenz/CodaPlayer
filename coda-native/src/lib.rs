mod audio;
mod config;
mod lyrics;
mod models;
mod providers;

use std::time::Duration;

use nsh_core::prelude::*;
use reqwest::Client;
use tokio::sync::OnceCell;

use crate::audio::Engine;
use crate::models::HealthResponse;
use crate::providers::{InnerTube, MusicProviders};

struct NativeState {
    providers: MusicProviders,
    engine: Engine,
    has_ffmpeg: bool,
    has_ffprobe: bool,
    has_ytdlp: bool,
}

static STATE: OnceCell<NativeState> = OnceCell::const_new();

async fn get_state() -> &'static NativeState {
    STATE
        .get_or_init(|| async {
            let has_ffmpeg = config::has_bin("ffmpeg").await;
            let has_ffprobe = config::has_bin("ffprobe").await;
            let has_ytdlp = config::has_bin("yt-dlp").await;

            let http = Client::builder()
                .timeout(Duration::from_secs(15))
                .user_agent(config::USER_AGENT)
                .build()
                .expect("Failed to build HTTP client");

            let innertube = InnerTube::new(http.clone());
            innertube.warm_up();
            let providers = MusicProviders::new(http, innertube, has_ytdlp, has_ffprobe);
            #[cfg(target_os = "android")]
            let engine = Engine::new();
            #[cfg(not(target_os = "android"))]
            let engine = Engine::new(config::has_bin("mpv").await);

            NativeState {
                providers,
                engine,
                has_ffmpeg,
                has_ffprobe,
                has_ytdlp,
            }
        })
        .await
}

/// Where a song streams from, as JSON.
async fn find_stream(
    source: Option<&str>,
    source_id: Option<&str>,
    title: &str,
    artist: &str,
    failed: bool,
) -> Option<String> {
    let providers = &get_state().await.providers;
    let stream = providers
        .resolve(source, source_id, title, artist, failed)
        .await?;
    serde_json::to_string(&stream).ok()
}

#[native_module("coda-native")]
fn native(registry: &mut Registry) {
    registry.module::<AudioEngine>().module::<MusicCatalog>();
}

/// In-process audio playback engine.
#[module]
pub struct AudioEngine;

#[module]
impl AudioEngine {
    /// Engine capabilities as JSON.
    pub async fn health() -> String {
        let s = get_state().await;
        let info = HealthResponse {
            ok: true,
            // Only mpv has the equalizer; a phone plays with what Android has
            engine: if s.engine.available && cfg!(not(target_os = "android")) {
                "native".to_string()
            } else {
                "builtin".to_string()
            },
            audio: s.engine.available,
            tiles_windows: config::tiles_windows(),
            ffmpeg: s.has_ffmpeg,
            ffprobe: s.has_ffprobe,
            yt_dlp: s.has_ytdlp,
            streaming: true,
        };
        serde_json::to_string(&info).unwrap_or_else(|_| "{}".to_string())
    }

    /// Current playback state as JSON.
    pub async fn state() -> String {
        let s = get_state().await;
        let st = s.engine.snapshot().await;
        serde_json::to_string(&st).unwrap_or_else(|_| "{}".to_string())
    }

    /// Loads and starts playing a media URL.
    pub async fn load(
        url: String,
        start_at: f64,
        volume: f64,
        user_agent: Option<String>,
    ) -> Result<String, String> {
        let s = get_state().await;
        let st = s
            .engine
            .load(&url, start_at, volume, user_agent.as_deref())
            .await?;
        serde_json::to_string(&st).map_err(|e| e.to_string())
    }

    /// Pauses or resumes playback.
    pub async fn set_paused(paused: bool) -> Result<String, String> {
        let s = get_state().await;
        let st = s.engine.set_paused(paused).await?;
        serde_json::to_string(&st).map_err(|e| e.to_string())
    }

    /// Stops playback and resets position.
    pub async fn stop() -> Result<String, String> {
        let s = get_state().await;
        let st = s.engine.stop().await?;
        serde_json::to_string(&st).map_err(|e| e.to_string())
    }

    /// Seeks to a position in seconds.
    pub async fn seek(seconds: f64) -> Result<String, String> {
        let s = get_state().await;
        let st = s.engine.seek(seconds).await?;
        serde_json::to_string(&st).map_err(|e| e.to_string())
    }

    /// Sets playback volume in the `[0, 1]` range.
    pub async fn set_volume(volume: f64) -> Result<String, String> {
        let s = get_state().await;
        let st = s.engine.set_volume(volume).await?;
        serde_json::to_string(&st).map_err(|e| e.to_string())
    }

    /// Applies 10-band equalizer gains (JSON array) and limiter toggle.
    pub async fn set_eq(bands_json: String, normalize: bool) -> Result<String, String> {
        let bands: Vec<f64> = serde_json::from_str(&bands_json).unwrap_or_default();
        let s = get_state().await;
        let st = s.engine.set_eq(&bands, Some(normalize)).await?;
        serde_json::to_string(&st).map_err(|e| e.to_string())
    }

    /// Tells the phone what plays and what is up next, as JSON: for the controls that Android shows,
    /// and to play on once the app is closed. Desktops have no use for it.
    pub async fn set_session(session: String) {
        #[cfg(target_os = "android")]
        get_state().await.engine.set_session(session).await;
        #[cfg(not(target_os = "android"))]
        let _ = session;
    }

    /// For an app that just opened: the session that plays already, as JSON.
    pub async fn attach() -> Option<String> {
        #[cfg(target_os = "android")]
        return get_state().await.engine.attach().await;
        #[cfg(not(target_os = "android"))]
        None
    }

    /// What is asked for next outside the app (in the notification, on the lock screen, on a
    /// headset): "play", "pause", "next", "previous" or "seek:" with the seconds. Waits for it.
    /// `None` when there will be nothing.
    pub async fn next_remote() -> Option<String> {
        #[cfg(target_os = "android")]
        return get_state().await.engine.next_remote().await;
        #[cfg(not(target_os = "android"))]
        None
    }

    /// Terminates the audio engine process.
    pub async fn shutdown() {
        if let Some(s) = STATE.get() {
            s.engine.shutdown().await;
        }
    }
}

/// In-process catalog search, stream resolution, and lyrics lookup.
#[module]
pub struct MusicCatalog;

#[module]
impl MusicCatalog {
    /// Trending tracks as JSON.
    pub async fn trending(limit: u32) -> String {
        let s = get_state().await;
        let items = s.providers.trending((limit as usize).clamp(1, 30)).await;
        serde_json::to_string(&items).unwrap_or_else(|_| "[]".to_string())
    }

    /// What a search finds, as JSON: songs, videos, albums, artists and playlists (`kind` "all"),
    /// or more of one of them.
    pub async fn search(query: String, kind: String) -> String {
        let s = get_state().await;
        serde_json::to_string(&s.providers.explore(&query, &kind).await)
            .unwrap_or_else(|_| "{}".to_string())
    }

    /// The page of an artist, album or playlist, as JSON.
    pub async fn page(id: String) -> Option<String> {
        let s = get_state().await;
        serde_json::to_string(&s.providers.page(&id).await?).ok()
    }

    /// Resolves a playable stream URL and optional request user-agent as JSON. `failed`: what it
    /// resolved to last did not play.
    pub async fn resolve(
        source: Option<String>,
        source_id: Option<String>,
        title: String,
        artist: String,
        failed: bool,
    ) -> Option<String> {
        find_stream(
            source.as_deref(),
            source_id.as_deref(),
            &title,
            &artist,
            failed,
        )
        .await
    }

    /// Whether lookups nobody asked for yet should wait: a music source turned some down.
    pub async fn resting() -> bool {
        get_state().await.providers.resting()
    }

    /// Fetches synced lyrics as JSON.
    pub async fn lyrics(
        title: String,
        artist: String,
        duration: f64,
        video_id: Option<String>,
    ) -> Option<String> {
        let s = get_state().await;
        let res = s
            .providers
            .lyrics(&title, &artist, duration, video_id.as_deref())
            .await?;
        serde_json::to_string(&res).ok()
    }

    /// Probes a local media file's duration in seconds.
    pub async fn probe_duration(path: String) -> Option<f64> {
        let s = get_state().await;
        s.providers.probe_duration(&path).await
    }
}
