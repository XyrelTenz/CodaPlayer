mod innertube;
mod lyrics_providers;
mod models;
mod mpv_engine;
mod providers;
mod proxy;

use std::process::Stdio;
use std::time::Duration;

use axum::extract::{Query, State};
use axum::http::StatusCode;
use axum::response::IntoResponse;
use axum::routing::{get, post};
use axum::{Json, Router};
use reqwest::Client;
use serde::Deserialize;
use tower_http::cors::{Any, CorsLayer};

use crate::innertube::InnerTube;
use crate::models::{
    EqRequest, HealthResponse, LoadRequest, PauseRequest, SeekRequest, VolumeRequest,
};
use crate::mpv_engine::MpvEngine;
use crate::providers::MusicProviders;

#[derive(Clone)]
pub struct AppState {
    pub http: Client,
    pub providers: MusicProviders,
    pub mpv: MpvEngine,
    pub has_ffmpeg: bool,
    pub has_ffprobe: bool,
    pub has_ytdlp: bool,
}

async fn has_bin(name: &str) -> bool {
    tokio::process::Command::new("which")
        .arg(name)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .await
        .is_ok_and(|s| s.success())
}

#[derive(Deserialize)]
struct SearchQuery {
    q: String,
    limit: Option<usize>,
}

#[derive(Deserialize)]
struct TrendingQuery {
    limit: Option<usize>,
}

#[derive(Deserialize)]
struct ResolveQuery {
    source: Option<String>,
    #[serde(rename = "sourceId")]
    source_id: Option<String>,
    title: String,
    artist: String,
}

#[derive(Deserialize)]
struct LyricsQuery {
    title: String,
    artist: String,
    duration: Option<f64>,
    #[serde(rename = "videoId")]
    video_id: Option<String>,
}

#[derive(Deserialize)]
struct ProbeQuery {
    path: String,
}

async fn health(State(state): State<AppState>) -> Json<HealthResponse> {
    Json(HealthResponse {
        ok: true,
        engine: if state.mpv.available {
            "native".to_string()
        } else {
            "proxy".to_string()
        },
        audio: state.mpv.available,
        ffmpeg: state.has_ffmpeg,
        ffprobe: state.has_ffprobe,
        yt_dlp: state.has_ytdlp,
        streaming: true,
    })
}

async fn trending(
    State(state): State<AppState>,
    Query(q): Query<TrendingQuery>,
) -> impl IntoResponse {
    let items = state.providers.trending(q.limit.unwrap_or(14).clamp(1, 30)).await;
    Json(items)
}

async fn search(
    State(state): State<AppState>,
    Query(q): Query<SearchQuery>,
) -> impl IntoResponse {
    let items = state
        .providers
        .search(&q.q, q.limit.unwrap_or(14).clamp(1, 30))
        .await;
    Json(items)
}

async fn resolve(
    State(state): State<AppState>,
    Query(q): Query<ResolveQuery>,
) -> impl IntoResponse {
    match state
        .providers
        .resolve(
            q.source.as_deref(),
            q.source_id.as_deref(),
            &q.title,
            &q.artist,
        )
        .await
    {
        Some(res) => Json(res).into_response(),
        None => (StatusCode::NOT_FOUND, "Stream unavailable").into_response(),
    }
}

async fn lyrics(
    State(state): State<AppState>,
    Query(q): Query<LyricsQuery>,
) -> impl IntoResponse {
    match state
        .providers
        .lyrics(
            &q.title,
            &q.artist,
            q.duration.unwrap_or(200.0),
            q.video_id.as_deref(),
        )
        .await
    {
        Some(res) => Json(res).into_response(),
        None => (StatusCode::NOT_FOUND, "No lyrics found").into_response(),
    }
}

async fn probe(
    State(state): State<AppState>,
    Query(q): Query<ProbeQuery>,
) -> impl IntoResponse {
    match state.providers.probe_duration(&q.path).await {
        Some(d) => Json(serde_json::json!({ "duration": d })).into_response(),
        None => (StatusCode::NOT_FOUND, "Could not probe duration").into_response(),
    }
}

async fn player_state(State(state): State<AppState>) -> impl IntoResponse {
    Json(state.mpv.snapshot().await)
}

async fn player_load(
    State(state): State<AppState>,
    Json(body): Json<LoadRequest>,
) -> impl IntoResponse {
    match state
        .mpv
        .load(
            &body.url,
            body.start_at.unwrap_or(0.0),
            body.volume.unwrap_or(0.82),
            body.user_agent.as_deref(),
        )
        .await
    {
        Ok(st) => Json(st).into_response(),
        Err(e) => (StatusCode::BAD_GATEWAY, e).into_response(),
    }
}

async fn player_pause(
    State(state): State<AppState>,
    Json(body): Json<PauseRequest>,
) -> impl IntoResponse {
    match state.mpv.set_paused(body.paused).await {
        Ok(st) => Json(st).into_response(),
        Err(e) => (StatusCode::BAD_GATEWAY, e).into_response(),
    }
}

async fn player_stop(State(state): State<AppState>) -> impl IntoResponse {
    match state.mpv.stop().await {
        Ok(st) => Json(st).into_response(),
        Err(e) => (StatusCode::BAD_GATEWAY, e).into_response(),
    }
}

async fn player_seek(
    State(state): State<AppState>,
    Json(body): Json<SeekRequest>,
) -> impl IntoResponse {
    match state.mpv.seek(body.seconds).await {
        Ok(st) => Json(st).into_response(),
        Err(e) => (StatusCode::BAD_GATEWAY, e).into_response(),
    }
}

async fn player_volume(
    State(state): State<AppState>,
    Json(body): Json<VolumeRequest>,
) -> impl IntoResponse {
    match state.mpv.set_volume(body.volume).await {
        Ok(st) => Json(st).into_response(),
        Err(e) => (StatusCode::BAD_GATEWAY, e).into_response(),
    }
}

async fn player_eq(
    State(state): State<AppState>,
    Json(body): Json<EqRequest>,
) -> impl IntoResponse {
    match state.mpv.set_eq(&body.bands, body.normalize).await {
        Ok(st) => Json(st).into_response(),
        Err(e) => (StatusCode::BAD_GATEWAY, e).into_response(),
    }
}

#[tokio::main]
async fn main() {
    let has_mpv = has_bin("mpv").await;
    let has_ffmpeg = has_bin("ffmpeg").await;
    let has_ffprobe = has_bin("ffprobe").await;
    let has_ytdlp = has_bin("yt-dlp").await;

    let http = Client::builder()
        .timeout(Duration::from_secs(15))
        .user_agent("CodaPlayer/0.1")
        .build()
        .expect("Failed to build HTTP client");

    let innertube = InnerTube::new(http.clone());
    let providers = MusicProviders::new(http.clone(), innertube, has_ytdlp, has_ffprobe);
    let mpv = MpvEngine::new(has_mpv);
    let state = AppState {
        http,
        providers,
        mpv: mpv.clone(),
        has_ffmpeg,
        has_ffprobe,
        has_ytdlp,
    };

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/trending", get(trending))
        .route("/api/search", get(search))
        .route("/api/resolve", get(resolve))
        .route("/api/lyrics", get(lyrics))
        .route("/api/probe", get(probe))
        .route("/api/proxy", get(proxy::proxy_stream))
        .route("/api/player/state", get(player_state))
        .route("/api/player/load", post(player_load))
        .route("/api/player/pause", post(player_pause))
        .route("/api/player/stop", post(player_stop))
        .route("/api/player/seek", post(player_seek))
        .route("/api/player/volume", post(player_volume))
        .route("/api/player/eq", post(player_eq))
        .layer(cors)
        .with_state(state);

    let port: u16 = std::env::var("CODAPLAYER_PORT")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(41920);
    let addr = format!("127.0.0.1:{port}");
    println!(
        "CodaPlayer backend listening on http://{addr} (audio={has_mpv}, ffmpeg={has_ffmpeg}, yt-dlp={has_ytdlp})"
    );

    let watchdog_mpv = mpv.clone();
    tokio::spawn(async move {
        let mut tick = tokio::time::interval(Duration::from_secs(1));
        loop {
            tick.tick().await;
            watchdog_mpv.stop_if_client_idle(Duration::from_secs(4)).await;
        }
    });

    let listener = tokio::net::TcpListener::bind(&addr)
        .await
        .expect("Failed to bind server port");
    axum::serve(listener, app)
        .with_graceful_shutdown(async move {
            let _ = tokio::signal::ctrl_c().await;
            mpv.shutdown().await;
        })
        .await
        .expect("Server exited with error");
}
