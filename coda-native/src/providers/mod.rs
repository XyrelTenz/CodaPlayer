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
const RESOLVE_CACHE_TTL: Duration = Duration::from_secs(1800);

#[derive(Clone)]
pub struct MusicProviders {
    client: Client,
    innertube: InnerTube,
    pub yt_dlp: bool,
    pub ffprobe: bool,
    trending_cache: Arc<RwLock<Option<(Instant, Vec<TrackDto>)>>>,
    search_cache: Arc<RwLock<HashMap<String, (Instant, Vec<TrackDto>)>>>,
    resolve_cache: Arc<RwLock<HashMap<String, (Instant, ResolveResponse)>>>,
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
            resolve_cache: Arc::new(RwLock::new(HashMap::new())),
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

        // Don't let a slow secondary provider block fast primary search results.
        let yt_fut = self.innertube.search_songs(q, limit);
        let audius_fut = search_audius(&self.client, q, (limit / 2).max(4));
        tokio::pin!(yt_fut);
        tokio::pin!(audius_fut);

        let (yt, audius) = tokio::select! {
            yt_res = &mut yt_fut => {
                let audius_res = if yt_res.is_empty() {
                    audius_fut.await
                } else {
                    tokio::time::timeout(Duration::from_millis(300), audius_fut)
                        .await
                        .unwrap_or_default()
                };
                (yt_res, audius_res)
            }
            audius_res = &mut audius_fut => {
                let yt_res = tokio::time::timeout(Duration::from_millis(3500), yt_fut)
                    .await
                    .unwrap_or_default();
                (yt_res, audius_res)
            }
        };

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

    async fn cache_resolved(
        &self,
        key: String,
        res: ResolveResponse,
        ttl: Duration,
    ) -> ResolveResponse {
        let now = Instant::now();
        let mut cache = self.resolve_cache.write().await;
        cache.retain(|_, (exp, _)| *exp > now);
        cache.insert(key, (now + ttl, res.clone()));
        res
    }

    pub async fn resolve(
        &self,
        source: Option<&str>,
        source_id: Option<&str>,
        title: &str,
        artist: &str,
    ) -> Option<ResolveResponse> {
        let clean_artist = artist.split('·').next().unwrap_or(artist).trim();
        let cache_key = format!(
            "{}::{}::{}::{}",
            source.unwrap_or(""),
            source_id.unwrap_or(""),
            clean_artist.to_lowercase(),
            title.to_lowercase(),
        );
        {
            let now = Instant::now();
            if let Some((exp, cached)) = self.resolve_cache.read().await.get(&cache_key)
                && *exp > now
            {
                return Some(cached.clone());
            }
        }

        if source == Some("youtube")
            && let Some(vid) = source_id.filter(|v| v.len() == 11)
            && let Some(stream) = self.innertube.resolve_stream(vid).await
        {
            return Some(
                self.cache_resolved(
                    cache_key,
                    ResolveResponse {
                        audio_url: wrap_proxy(&stream.url),
                        direct_url: stream.url,
                        user_agent: Some(stream.user_agent),
                        artwork_url: None,
                        is_preview: false,
                        source_label: "Full".to_string(),
                        duration: stream.duration,
                    },
                    RESOLVE_CACHE_TTL,
                )
                .await,
            );
        }

        if source == Some("audius")
            && let Some(id) = source_id
        {
            let url = format!("{AUDIUS_BASE}/tracks/{}/stream", urlencoding(id));
            let resp = self
                .client
                .get(&url)
                .query(&[("app_name", AUDIUS_APP), ("no_redirect", "true")])
                .timeout(Duration::from_secs(4))
                .send()
                .await
                .ok()?;
            let body: serde_json::Value = resp.json().await.ok()?;
            let direct = body
                .get("data")
                .and_then(|v| v.as_str())
                .map(str::to_string)
                .unwrap_or_else(|| format!("{url}?app_name={AUDIUS_APP}"));
            return Some(
                self.cache_resolved(
                    cache_key,
                    ResolveResponse {
                        audio_url: wrap_proxy(&direct),
                        direct_url: direct,
                        user_agent: None,
                        artwork_url: None,
                        is_preview: false,
                        source_label: "Full".to_string(),
                        duration: None,
                    },
                    CACHE_TTL,
                )
                .await,
            );
        }

        // Fast in-process InnerTube lookup first; keep yt-dlp subprocess only as a last resort.
        let yt_hits = self
            .innertube
            .search_songs(&format!("{title} {clean_artist}"), 6)
            .await;
        if let Some(best) = pick_best_track_match(&yt_hits, title, clean_artist)
            && let Some(vid) = best.source_id.as_deref().filter(|v| v.len() == 11)
            && let Some(stream) = self.innertube.resolve_stream(vid).await
        {
            return Some(
                self.cache_resolved(
                    cache_key,
                    ResolveResponse {
                        audio_url: wrap_proxy(&stream.url),
                        direct_url: stream.url,
                        user_agent: Some(stream.user_agent),
                        artwork_url: best.artwork_url.clone(),
                        is_preview: false,
                        source_label: "Full".to_string(),
                        duration: stream.duration.or(Some(best.duration)),
                    },
                    RESOLVE_CACHE_TTL,
                )
                .await,
            );
        }

        let itunes_hits = search_itunes(&self.client, &format!("{title} {clean_artist}"), 10).await;
        if let Some(best) = pick_best_track_match(&itunes_hits, title, clean_artist)
            && let Some(direct) = best.audio_url.clone()
        {
            return Some(
                self.cache_resolved(
                    cache_key,
                    ResolveResponse {
                        audio_url: wrap_proxy(&direct),
                        direct_url: direct,
                        user_agent: None,
                        artwork_url: best.artwork_url.clone(),
                        is_preview: true,
                        source_label: "30s Preview".to_string(),
                        duration: Some(30.0),
                    },
                    RESOLVE_CACHE_TTL,
                )
                .await,
            );
        }

        let audius_hits = search_audius(&self.client, &format!("{title} {clean_artist}"), 8).await;
        if let Some(first) = pick_best_track_match(&audius_hits, title, clean_artist)
            && let Some(sid) = first.source_id.as_deref()
            && let Some(res) =
                Box::pin(self.resolve(Some("audius"), Some(sid), title, artist)).await
        {
            return Some(self.cache_resolved(cache_key, res, CACHE_TTL).await);
        }

        if self.yt_dlp {
            let query = format!("ytsearch1:{title} {clean_artist} audio");
            if let Some(url) = resolve_via_ytdlp(&query).await {
                return Some(
                    self.cache_resolved(
                        cache_key,
                        ResolveResponse {
                            audio_url: wrap_proxy(&url),
                            direct_url: url,
                            user_agent: None,
                            artwork_url: None,
                            is_preview: false,
                            source_label: "Full".to_string(),
                            duration: None,
                        },
                        RESOLVE_CACHE_TTL,
                    )
                    .await,
                );
            }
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
