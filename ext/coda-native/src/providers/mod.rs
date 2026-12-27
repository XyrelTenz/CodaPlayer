pub mod catalog;
pub mod innertube;

use std::collections::HashMap;
use std::sync::Arc;
use std::time::{Duration, Instant};

use reqwest::Client;
use tokio::process::Command;
use tokio::sync::RwLock;

use crate::lyrics;
use crate::models::{LyricsResponse, ResolveResponse, TrackDto};
use catalog::{
    AUDIUS_APP, AUDIUS_BASE, fetch_audius_trending, pick_best_track_match, resolve_via_ytdlp,
    search_audius, search_itunes, urlencoding, wrap_proxy,
};
pub use innertube::InnerTube;

const CACHE_TTL: Duration = Duration::from_secs(300);

#[derive(Clone)]
pub struct MusicProviders {
    client: Client,
    innertube: InnerTube,
    pub yt_dlp: bool,
    pub ffprobe: bool,
    trending_cache: Arc<RwLock<Option<(Instant, Vec<TrackDto>)>>>,
    search_cache: Arc<RwLock<HashMap<String, (Instant, Vec<TrackDto>)>>>,
    lyrics_cache: Arc<RwLock<HashMap<String, LyricsResponse>>>,
}

impl MusicProviders {
    pub fn new(client: Client, innertube: InnerTube, yt_dlp: bool, ffprobe: bool) -> Self {
        Self {
            client,
            innertube,
            yt_dlp,
            ffprobe,
            trending_cache: Arc::new(RwLock::new(None)),
            search_cache: Arc::new(RwLock::new(HashMap::new())),
            lyrics_cache: Arc::new(RwLock::new(HashMap::new())),
        }
    }

    pub async fn trending(&self, limit: usize) -> Vec<TrackDto> {
        {
            let guard = self.trending_cache.read().await;
            if let Some((at, items)) = guard.as_ref()
                && at.elapsed() < CACHE_TTL
                && !items.is_empty()
            {
                return items.iter().take(limit).cloned().collect();
            }
        }
        let items = fetch_audius_trending(&self.client, limit.max(16)).await;
        if !items.is_empty() {
            *self.trending_cache.write().await = Some((Instant::now(), items.clone()));
        }
        items.into_iter().take(limit).collect()
    }

    pub async fn search(&self, query: &str, limit: usize) -> Vec<TrackDto> {
        let q = query.trim();
        if q.len() < 2 {
            return Vec::new();
        }
        let key = format!("{}::{}", q.to_lowercase(), limit);
        {
            let guard = self.search_cache.read().await;
            if let Some((at, items)) = guard.get(&key)
                && at.elapsed() < CACHE_TTL
            {
                return items.clone();
            }
        }

        let (yt, audius) = tokio::join!(
            self.innertube.search_songs(q, limit),
            search_audius(&self.client, q, (limit / 2).max(4)),
        );

        let mut merged = Vec::with_capacity(yt.len() + audius.len());
        merged.extend(yt);
        for t in audius {
            if merged.len() >= limit + 6 {
                break;
            }
            merged.push(t);
        }

        if merged.is_empty() {
            merged = search_itunes(&self.client, q, limit).await;
        }

        if !merged.is_empty() {
            self.search_cache
                .write()
                .await
                .insert(key, (Instant::now(), merged.clone()));
        }
        merged
    }

    pub async fn resolve(
        &self,
        source: Option<&str>,
        source_id: Option<&str>,
        title: &str,
        artist: &str,
    ) -> Option<ResolveResponse> {
        let clean_artist = artist.split('·').next().unwrap_or(artist).trim();

        if source == Some("youtube")
            && let Some(vid) = source_id.filter(|v| v.len() == 11)
            && let Some(stream) = self.innertube.resolve_stream(vid).await
        {
            return Some(ResolveResponse {
                audio_url: wrap_proxy(&stream.url),
                direct_url: stream.url,
                user_agent: Some(stream.user_agent),
                artwork_url: None,
                is_preview: false,
                source_label: "Full".to_string(),
                duration: stream.duration,
            });
        }

        if source == Some("audius")
            && let Some(id) = source_id
        {
            let url = format!("{AUDIUS_BASE}/tracks/{}/stream", urlencoding(id));
            let resp = self
                .client
                .get(&url)
                .query(&[("app_name", AUDIUS_APP), ("no_redirect", "true")])
                .timeout(Duration::from_secs(7))
                .send()
                .await
                .ok()?;
            let body: serde_json::Value = resp.json().await.ok()?;
            let direct = body
                .get("data")
                .and_then(|v| v.as_str())
                .map(str::to_string)
                .unwrap_or_else(|| format!("{url}?app_name={AUDIUS_APP}"));
            return Some(ResolveResponse {
                audio_url: wrap_proxy(&direct),
                direct_url: direct,
                user_agent: None,
                artwork_url: None,
                is_preview: false,
                source_label: "Full".to_string(),
                duration: None,
            });
        }

        if self.yt_dlp {
            let query = format!("ytsearch1:{title} {clean_artist} audio");
            if let Some(url) = resolve_via_ytdlp(&query).await {
                return Some(ResolveResponse {
                    audio_url: wrap_proxy(&url),
                    direct_url: url,
                    user_agent: None,
                    artwork_url: None,
                    is_preview: false,
                    source_label: "Full".to_string(),
                    duration: None,
                });
            }
        }

        let yt_hits = self
            .innertube
            .search_songs(&format!("{title} {clean_artist}"), 6)
            .await;
        if let Some(best) = pick_best_track_match(&yt_hits, title, clean_artist)
            && let Some(vid) = best.source_id.as_deref().filter(|v| v.len() == 11)
            && let Some(stream) = self.innertube.resolve_stream(vid).await
        {
            return Some(ResolveResponse {
                audio_url: wrap_proxy(&stream.url),
                direct_url: stream.url,
                user_agent: Some(stream.user_agent),
                artwork_url: best.artwork_url.clone(),
                is_preview: false,
                source_label: "Full".to_string(),
                duration: stream.duration.or(Some(best.duration)),
            });
        }

        let itunes_hits = search_itunes(&self.client, &format!("{title} {clean_artist}"), 10).await;
        if let Some(best) = pick_best_track_match(&itunes_hits, title, clean_artist)
            && let Some(direct) = best.audio_url.clone()
        {
            return Some(ResolveResponse {
                audio_url: wrap_proxy(&direct),
                direct_url: direct,
                user_agent: None,
                artwork_url: best.artwork_url.clone(),
                is_preview: true,
                source_label: "30s Preview".to_string(),
                duration: Some(30.0),
            });
        }

        let audius_hits = search_audius(&self.client, &format!("{title} {clean_artist}"), 8).await;
        if let Some(first) = pick_best_track_match(&audius_hits, title, clean_artist)
            && let Some(sid) = first.source_id.as_deref()
        {
            return Box::pin(self.resolve(Some("audius"), Some(sid), title, artist)).await;
        }

        None
    }

    pub async fn lyrics(
        &self,
        title: &str,
        artist: &str,
        duration_sec: f64,
        video_id: Option<&str>,
    ) -> Option<LyricsResponse> {
        let clean_artist = artist.split('·').next().unwrap_or(artist).trim();
        let key = format!(
            "{}::{}::{}",
            clean_artist.to_lowercase(),
            title.to_lowercase(),
            video_id.unwrap_or("")
        );
        if let Some(cached) = self.lyrics_cache.read().await.get(&key) {
            return Some(cached.clone());
        }

        let result =
            lyrics::fetch_best_lyrics(&self.client, title, clean_artist, duration_sec, video_id)
                .await;
        if let Some(ref hit) = result {
            self.lyrics_cache.write().await.insert(key, hit.clone());
        }
        result
    }

    pub async fn probe_duration(&self, path: &str) -> Option<f64> {
        if !self.ffprobe {
            return None;
        }
        let out = Command::new("ffprobe")
            .args([
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                path,
            ])
            .output()
            .await
            .ok()?;
        if !out.status.success() {
            return None;
        }
        String::from_utf8_lossy(&out.stdout)
            .trim()
            .parse::<f64>()
            .ok()
            .filter(|d| d.is_finite() && *d > 0.0)
    }
}
