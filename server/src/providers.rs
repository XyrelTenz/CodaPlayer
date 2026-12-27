use std::collections::HashMap;
use std::sync::Arc;
use std::time::{Duration, Instant};

use reqwest::Client;
use serde::Deserialize;
use tokio::process::Command;
use tokio::sync::RwLock;

use crate::innertube::InnerTube;
use crate::lyrics_providers;
use crate::models::{LyricsResponse, ResolveResponse, TrackDto};

const AUDIUS_BASE: &str = "https://api.audius.co/v1";
const AUDIUS_APP: &str = "CodaPlayer";
const ITUNES_BASE: &str = "https://itunes.apple.com";
const CACHE_TTL: Duration = Duration::from_secs(300);

const FALLBACK_VARIANTS: &[&str] = &[
    "indigoWave",
    "cyanEclipse",
    "amberMist",
    "emeraldGlow",
    "violetRain",
    "nightRoad",
    "sunsetSil",
    "crimsonTape",
];

const FALLBACK_ACCENTS: &[[&str; 3]] = &[
    ["#60a5fa", "#1e293b", "#172536"],
    ["#f59e0b", "#451a03", "#2b1d14"],
    ["#a78bfa", "#2e1065", "#24193d"],
    ["#34d399", "#064e3b", "#122b26"],
    ["#f43f5e", "#4c0519", "#301622"],
    ["#38bdf8", "#0c4a6e", "#14293d"],
];

fn hash_idx(seed: &str, len: usize) -> usize {
    let mut h: u32 = 0;
    for b in seed.bytes() {
        h = h.wrapping_mul(31).wrapping_add(b as u32);
    }
    (h as usize) % len
}

fn pick_variant(seed: &str) -> String {
    FALLBACK_VARIANTS[hash_idx(seed, FALLBACK_VARIANTS.len())].to_string()
}

fn pick_accents(seed: &str) -> [String; 3] {
    let a = FALLBACK_ACCENTS[hash_idx(seed, FALLBACK_ACCENTS.len())];
    [a[0].to_string(), a[1].to_string(), a[2].to_string()]
}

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
        let items = self.fetch_audius_trending(limit.max(16)).await;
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
            self.search_audius(q, (limit / 2).max(4)),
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
            merged = self.search_itunes(q, limit).await;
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
            if let Some(url) = self.resolve_via_ytdlp(&query).await {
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

        let itunes_hits = self
            .search_itunes(&format!("{title} {clean_artist}"), 10)
            .await;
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

        let audius_hits = self
            .search_audius(&format!("{title} {clean_artist}"), 8)
            .await;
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

        let result = lyrics_providers::fetch_best_lyrics(
            &self.client,
            title,
            clean_artist,
            duration_sec,
            video_id,
        )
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

    async fn resolve_via_ytdlp(&self, query: &str) -> Option<String> {
        let out = Command::new("yt-dlp")
            .args([
                "-f",
                "bestaudio[ext=m4a]/bestaudio",
                "-g",
                "--no-warnings",
                query,
            ])
            .output()
            .await
            .ok()?;
        if !out.status.success() {
            return None;
        }
        let url = String::from_utf8_lossy(&out.stdout)
            .lines()
            .next()
            .map(str::trim)
            .unwrap_or("")
            .to_string();
        if url.starts_with("http") {
            Some(url)
        } else {
            None
        }
    }

    async fn fetch_audius_trending(&self, limit: usize) -> Vec<TrackDto> {
        let resp = self
            .client
            .get(format!("{AUDIUS_BASE}/tracks/trending"))
            .query(&[("app_name", AUDIUS_APP), ("limit", &limit.to_string())])
            .timeout(Duration::from_secs(8))
            .send()
            .await;
        let Ok(r) = resp else { return Vec::new() };
        let Ok(body) = r.json::<AudiusList>().await else {
            return Vec::new();
        };
        body.data.into_iter().filter_map(map_audius).collect()
    }

    async fn search_audius(&self, query: &str, limit: usize) -> Vec<TrackDto> {
        let resp = self
            .client
            .get(format!("{AUDIUS_BASE}/tracks/search"))
            .query(&[
                ("query", query),
                ("app_name", AUDIUS_APP),
                ("limit", &limit.to_string()),
            ])
            .timeout(Duration::from_secs(8))
            .send()
            .await;
        let Ok(r) = resp else { return Vec::new() };
        let Ok(body) = r.json::<AudiusList>().await else {
            return Vec::new();
        };
        body.data.into_iter().filter_map(map_audius).collect()
    }

    async fn search_itunes(&self, query: &str, limit: usize) -> Vec<TrackDto> {
        let resp = self
            .client
            .get(format!("{ITUNES_BASE}/search"))
            .query(&[
                ("term", query),
                ("entity", "song"),
                ("limit", &limit.to_string()),
            ])
            .timeout(Duration::from_secs(8))
            .send()
            .await;
        let Ok(r) = resp else { return Vec::new() };
        let Ok(body) = r.json::<ItunesList>().await else {
            return Vec::new();
        };
        body.results.into_iter().filter_map(map_itunes).collect()
    }
}

fn wrap_proxy(direct_url: &str) -> String {
    format!(
        "http://127.0.0.1:41920/api/proxy?url={}",
        urlencoding(direct_url)
    )
}

fn urlencoding(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for b in input.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            _ => {
                out.push('%');
                out.push_str(&format!("{b:02X}"));
            }
        }
    }
    out
}

#[derive(Deserialize)]
struct AudiusList {
    #[serde(default)]
    data: Vec<AudiusTrack>,
}

#[derive(Deserialize)]
struct AudiusTrack {
    id: String,
    title: String,
    duration: Option<f64>,
    genre: Option<String>,
    mood: Option<String>,
    play_count: Option<u64>,
    release_date: Option<String>,
    user: Option<AudiusUser>,
    artwork: Option<HashMap<String, String>>,
}

#[derive(Deserialize)]
struct AudiusUser {
    name: Option<String>,
    handle: Option<String>,
}

fn map_audius(item: AudiusTrack) -> Option<TrackDto> {
    if item.id.is_empty() || item.title.trim().is_empty() {
        return None;
    }
    let art = item.artwork.as_ref().and_then(|m| {
        m.get("480x480")
            .or_else(|| m.get("1000x1000"))
            .or_else(|| m.get("150x150"))
            .cloned()
    });
    let year = item
        .release_date
        .as_deref()
        .and_then(|s| s.get(0..4))
        .and_then(|s| s.parse::<u32>().ok());
    let genre = item.genre.unwrap_or_else(|| "Electronic".to_string());
    let artist = item
        .user
        .and_then(|u| u.name.or(u.handle))
        .unwrap_or_else(|| "Unknown Artist".to_string());
    let stream_url = format!(
        "{AUDIUS_BASE}/tracks/{}/stream?app_name={AUDIUS_APP}",
        urlencoding(&item.id)
    );
    Some(TrackDto {
        id: format!("audius-{}", item.id),
        source: "audius".to_string(),
        source_id: Some(item.id.clone()),
        title: item.title.trim().to_string(),
        artist,
        album: format!("{genre} · Full Track"),
        duration: item.duration.unwrap_or(180.0).max(10.0),
        year,
        genre,
        moods: vec![item.mood.unwrap_or_else(|| "Chill".to_string())],
        plays: item.play_count.unwrap_or(0),
        art_variant: pick_variant(&item.title),
        accent_colors: pick_accents(&item.id),
        artwork_url: art,
        audio_url: Some(stream_url),
        is_preview: false,
        stream_resolved: false,
        source_label: "Full".to_string(),
    })
}

#[derive(Deserialize)]
struct ItunesList {
    #[serde(default)]
    results: Vec<ItunesTrack>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ItunesTrack {
    track_id: Option<u64>,
    track_name: Option<String>,
    artist_name: Option<String>,
    collection_name: Option<String>,
    track_time_millis: Option<f64>,
    primary_genre_name: Option<String>,
    release_date: Option<String>,
    preview_url: Option<String>,
    artwork_url100: Option<String>,
}

fn map_itunes(item: ItunesTrack) -> Option<TrackDto> {
    let tid = item.track_id?;
    let title = item.track_name?.trim().to_string();
    let preview = item.preview_url?;
    let seed = tid.to_string();
    let artwork = item
        .artwork_url100
        .map(|u| u.replace("100x100bb.", "600x600bb."));
    let genre = item.primary_genre_name.unwrap_or_else(|| "Pop".to_string());
    let year = item
        .release_date
        .as_deref()
        .and_then(|s| s.get(0..4))
        .and_then(|s| s.parse::<u32>().ok());
    Some(TrackDto {
        id: format!("itunes-{tid}"),
        source: "itunes".to_string(),
        source_id: Some(seed.clone()),
        title: title.clone(),
        artist: item
            .artist_name
            .unwrap_or_else(|| "Unknown Artist".to_string()),
        album: item.collection_name.unwrap_or_else(|| "Single".to_string()),
        duration: (item.track_time_millis.unwrap_or(30_000.0) / 1000.0).max(15.0),
        year,
        genre: genre.clone(),
        moods: vec![genre],
        plays: 0,
        art_variant: pick_variant(&title),
        accent_colors: pick_accents(&seed),
        artwork_url: artwork,
        audio_url: Some(preview),
        is_preview: true,
        stream_resolved: true,
        source_label: "30s Preview".to_string(),
    })
}

fn norm(s: &str) -> String {
    lyrics_providers::norm(s)
}

fn pick_best_track_match<'a>(
    candidates: &'a [TrackDto],
    target_title: &str,
    target_artist: &str,
) -> Option<&'a TrackDto> {
    let tt = norm(target_title);
    let ta = norm(target_artist);
    candidates
        .iter()
        .filter_map(|c| {
            let ct = norm(&c.title);
            let ca = norm(&c.artist);
            let mut score: i32 = 0;
            if ct == tt {
                score += 120;
            } else if ct.contains(&tt) || tt.contains(&ct) {
                score += 65;
            } else {
                return None;
            }
            if ca == ta {
                score += 90;
            } else if ca.contains(&ta) || ta.contains(&ca) {
                score += 55;
            }
            Some((score, c))
        })
        .max_by_key(|(s, _)| *s)
        .filter(|(s, _)| *s >= 100)
        .map(|(_, c)| c)
}
