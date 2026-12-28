use std::collections::HashMap;
use std::sync::Arc;
use std::sync::atomic::{AtomicI64, AtomicUsize, Ordering};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use reqwest::Client;
use serde_json::{Value, json};
use tokio::sync::RwLock;

use crate::models::TrackDto;

const REST_AFTER_REFUSAL_SECS: i64 = 15 * 60;
const REST_AFTER_TIMEOUT_SECS: i64 = 2 * 60;

#[derive(Clone)]
pub struct InnerTube {
    http: Client,
    visitor_data: Arc<RwLock<Option<String>>>,
    own_visitors: Arc<RwLock<HashMap<&'static str, String>>>,
    stream_cache: Arc<RwLock<HashMap<String, CachedStream>>>,
    preferred_client: Arc<AtomicUsize>,
    refused_until: Arc<AtomicI64>,
    slow_until: Arc<AtomicI64>,
}

#[derive(Clone)]
pub struct CachedStream {
    pub url: String,
    pub user_agent: String,
    pub duration: Option<f64>,
    pub expires_at: i64,
}

#[derive(Clone, Copy)]
struct ClientSpec {
    name: &'static str,
    version: &'static str,
    id: &'static str,
    user_agent: &'static str,
    os_name: Option<&'static str>,
    os_version: Option<&'static str>,
    device_make: Option<&'static str>,
    device_model: Option<&'static str>,
    api_origin: &'static str,
    api_format_version: &'static str,
    client_screen: Option<&'static str>,
    platform: Option<&'static str>,
    own_visitor_id: bool,
    send_origin_headers: bool,
}

const WEB_UA: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0";

const WEB_REMIX: ClientSpec = ClientSpec {
    name: "WEB_REMIX",
    version: "1.20260707.12.00",
    id: "67",
    user_agent: WEB_UA,
    os_name: None,
    os_version: None,
    device_make: None,
    device_model: None,
    api_origin: "https://music.youtube.com",
    api_format_version: "1",
    client_screen: None,
    platform: None,
    own_visitor_id: false,
    send_origin_headers: true,
};

const VISION_OS: ClientSpec = ClientSpec {
    name: "VISIONOS",
    version: "1.04",
    id: "101",
    user_agent: "com.google.visionos.youtube/1.04(RealityDevice17,1; U; CPU visionOS 26_6_0 like Mac OS X; US)",
    os_name: Some("visionOS"),
    os_version: Some("26.6.0.23O770"),
    device_make: Some("Apple"),
    device_model: Some("RealityDevice17,1"),
    api_origin: "https://www.youtube.com",
    api_format_version: "2",
    client_screen: Some("WATCH"),
    platform: Some("MOBILE"),
    own_visitor_id: true,
    send_origin_headers: false,
};

const IPAD_OS: ClientSpec = ClientSpec {
    name: "IOS",
    version: "21.03.3",
    id: "5",
    user_agent: "com.google.ios.youtube/21.03.3 (iPad7,6; U; CPU iPadOS 17_7_10 like Mac OS X; en-US)",
    os_name: Some("iPadOS"),
    os_version: Some("17.7.10.21H450"),
    device_make: Some("Apple"),
    device_model: Some("iPad7,6"),
    api_origin: "https://music.youtube.com",
    api_format_version: "1",
    client_screen: None,
    platform: None,
    own_visitor_id: false,
    send_origin_headers: false,
};

fn build_context(spec: &ClientSpec, visitor: Option<&str>) -> Value {
    let mut client = json!({
        "clientName": spec.name,
        "clientVersion": spec.version,
        "gl": "US",
        "hl": "en",
    });
    if let Some(m) = client.as_object_mut() {
        if let Some(v) = spec.client_screen {
            m.insert("clientScreen".into(), json!(v));
            m.insert("utcOffsetMinutes".into(), json!(0));
        }
        if let Some(v) = spec.platform {
            m.insert("platform".into(), json!(v));
        }
        if let Some(v) = spec.os_name {
            m.insert("osName".into(), json!(v));
        }
        if let Some(v) = spec.os_version {
            m.insert("osVersion".into(), json!(v));
        }
        if let Some(v) = spec.device_make {
            m.insert("deviceMake".into(), json!(v));
        }
        if let Some(v) = spec.device_model {
            m.insert("deviceModel".into(), json!(v));
        }
        if let Some(v) = visitor {
            m.insert("visitorData".into(), json!(v));
        }
    }
    json!({ "client": client })
}

fn parse_duration_text(text: &str) -> Option<f64> {
    let parts: Vec<f64> = text
        .trim()
        .split(':')
        .filter_map(|p| p.trim().parse::<f64>().ok())
        .collect();
    match parts.as_slice() {
        [m, s] => Some(m * 60.0 + s),
        [h, m, s] => Some(h * 3600.0 + m * 60.0 + s),
        _ => None,
    }
}

fn upgrade_yt_thumb(url: &str) -> String {
    if url.contains("googleusercontent.com") || url.contains("yt3.ggpht.com") {
        if let Some((base, _)) = url.rsplit_once('=') {
            return format!("{base}=w1200-h1200-l90-rj");
        }
    }
    url.to_string()
}

fn now_unix() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64
}

fn runs_text(val: &Value) -> String {
    val.get("runs")
        .and_then(|r| r.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|x| x.get("text").and_then(|t| t.as_str()))
                .collect::<String>()
        })
        .unwrap_or_default()
}

impl InnerTube {
    pub fn new(http: Client) -> Self {
        Self {
            http,
            visitor_data: Arc::new(RwLock::new(None)),
            own_visitors: Arc::new(RwLock::new(HashMap::new())),
            stream_cache: Arc::new(RwLock::new(HashMap::new())),
            preferred_client: Arc::new(AtomicUsize::new(0)),
            refused_until: Arc::new(AtomicI64::new(0)),
            slow_until: Arc::new(AtomicI64::new(0)),
        }
    }

    /// Whether YouTube Music turned requests down lately, so that none are sent for a while.
    fn refused(&self) -> bool {
        now_unix() < self.refused_until.load(Ordering::Relaxed)
    }

    /// Whether to send only what the user is waiting for: it refused or was too slow lately.
    pub fn resting(&self) -> bool {
        self.refused() || now_unix() < self.slow_until.load(Ordering::Relaxed)
    }

    pub fn warm_up(&self) {
        let this = self.clone();
        tokio::spawn(async move {
            let _ = tokio::join!(this.ensure_visitor_data(), this.visitor_for(&VISION_OS));
        });
    }

    async fn ensure_visitor_data(&self) -> Option<String> {
        if let Some(v) = self.visitor_data.read().await.clone() {
            return Some(v);
        }
        let resp = self
            .http
            .get("https://music.youtube.com/sw.js_data")
            .header("User-Agent", WEB_UA)
            .timeout(Duration::from_secs(3))
            .send()
            .await
            .ok()?;
        let text = resp.text().await.ok()?;
        let body = text.strip_prefix(")]}'\n").or_else(|| text.get(5..))?;
        let json: Value = serde_json::from_str(body).ok()?;
        let arr = json.get(0)?.get(2)?.as_array()?;
        let found = arr
            .iter()
            .filter_map(|v| v.as_str())
            .find(|s| s.starts_with("Cgt") || s.starts_with("Cgs"))
            .map(str::to_string);
        if let Some(ref v) = found {
            *self.visitor_data.write().await = Some(v.clone());
        }
        found
    }

    async fn visitor_for(&self, spec: &ClientSpec) -> Option<String> {
        if !spec.own_visitor_id {
            return self.ensure_visitor_data().await;
        }
        if let Some(v) = self.own_visitors.read().await.get(spec.name).cloned() {
            return Some(v);
        }
        let body = json!({ "context": build_context(spec, None) });
        let val = self.post_inner("visitor_id", spec, body, None).await.ok()?;
        let visitor = val
            .get("responseContext")
            .and_then(|r| r.get("visitorData"))
            .and_then(|v| v.as_str())
            .map(str::to_string)?;
        self.own_visitors
            .write()
            .await
            .insert(spec.name, visitor.clone());
        Some(visitor)
    }

    async fn post_inner(
        &self,
        endpoint: &str,
        spec: &ClientSpec,
        mut body: Value,
        visitor: Option<&str>,
    ) -> Result<Value, String> {
        if self.refused() {
            return Err("refused lately".to_string());
        }
        let url = format!(
            "{}/youtubei/v1/{endpoint}?prettyPrint=false",
            spec.api_origin
        );
        if let Some(obj) = body.as_object_mut() {
            obj.insert("context".into(), build_context(spec, visitor));
        }

        let mut req = self
            .http
            .post(&url)
            .header("Content-Type", "application/json")
            .header("User-Agent", spec.user_agent)
            .header("Accept-Language", "en-US,en;q=0.9")
            .header("X-Goog-Api-Format-Version", spec.api_format_version)
            .header("X-YouTube-Client-Name", spec.id)
            .header("X-YouTube-Client-Version", spec.version)
            // A refusal takes over 6 seconds to come, and has to be seen to be respected
            .timeout(Duration::from_secs(8));

        if spec.send_origin_headers {
            req = req
                .header("X-Origin", spec.api_origin)
                .header("Referer", format!("{}/", spec.api_origin));
        }
        if let Some(v) = visitor {
            req = req.header("X-Goog-Visitor-Id", v);
        }

        let resp = req.json(&body).send().await.map_err(|e| {
            if e.is_timeout() {
                self.slow_until
                    .store(now_unix() + REST_AFTER_TIMEOUT_SECS, Ordering::Relaxed);
            }
            e.to_string()
        })?;
        if matches!(resp.status().as_u16(), 403 | 429) {
            self.refused_until
                .store(now_unix() + REST_AFTER_REFUSAL_SECS, Ordering::Relaxed);
        }
        if !resp.status().is_success() {
            return Err(format!("HTTP {}", resp.status().as_u16()));
        }
        resp.json::<Value>().await.map_err(|e| e.to_string())
    }

    pub async fn search_songs(&self, query: &str, limit: usize) -> Vec<TrackDto> {
        let visitor = self.ensure_visitor_data().await;
        let body = json!({
            "query": query,
            "params": "EgWKAQIIAWoKEAkQBRAKEAMQBA=="
        });
        let Ok(resp) = self
            .post_inner("search", &WEB_REMIX, body, visitor.as_deref())
            .await
        else {
            return Vec::new();
        };

        let Some(contents) = resp
            .pointer("/contents/tabbedSearchResultsRenderer/tabs/0/tabRenderer/content/sectionListRenderer/contents")
            .and_then(|v| v.as_array())
        else {
            return Vec::new();
        };

        let mut out = Vec::new();
        for section in contents {
            let Some(rows) = section
                .pointer("/musicShelfRenderer/contents")
                .and_then(|v| v.as_array())
            else {
                continue;
            };
            for row in rows {
                let Some(item) = row.get("musicResponsiveListItemRenderer") else {
                    continue;
                };
                if let Some(dto) = parse_song_row(item) {
                    out.push(dto);
                    if out.len() >= limit {
                        return out;
                    }
                }
            }
        }
        out
    }

    pub async fn resolve_stream(&self, video_id: &str) -> Option<CachedStream> {
        let now = now_unix();
        if let Some(cached) = self.stream_cache.read().await.get(video_id).cloned()
            && cached.expires_at > now
        {
            return Some(cached);
        }

        let clients = [VISION_OS, IPAD_OS];
        let pref = self.preferred_client.load(Ordering::Relaxed).min(1);
        for idx in [pref, 1 - pref] {
            let spec = clients[idx];
            let visitor = self.visitor_for(&spec).await;
            let body = json!({
                "videoId": video_id,
                "contentCheckOk": true,
                "racyCheckOk": true,
            });
            let Ok(resp) = self
                .post_inner("player", &spec, body, visitor.as_deref())
                .await
            else {
                continue;
            };
            let status = resp
                .pointer("/playabilityStatus/status")
                .and_then(|v| v.as_str())
                .unwrap_or("");
            if status != "OK" {
                continue;
            }
            let Some(picked) = pick_best_audio(&resp, &spec) else {
                continue;
            };
            if !self
                .serves_whole_song(&picked.url, &picked.user_agent, picked.content_length)
                .await
            {
                continue;
            }
            self.preferred_client.store(idx, Ordering::Relaxed);
            let mut cache = self.stream_cache.write().await;
            cache.retain(|_, v| v.expires_at > now);
            cache.insert(video_id.to_string(), picked.stream.clone());
            return Some(picked.stream);
        }
        None
    }

    async fn serves_whole_song(&self, url: &str, ua: &str, size: Option<u64>) -> bool {
        let byte = size
            .map(|s| (s * 4 / 5).max(1_048_576).min(s.saturating_sub(1)))
            .unwrap_or(1_572_864);
        let res = self
            .http
            .get(url)
            .header("User-Agent", ua)
            .header("Range", format!("bytes={byte}-{byte}"))
            .timeout(Duration::from_millis(2500))
            .send()
            .await;
        match res {
            Ok(r) => r.status().is_success() || (size.is_none() && r.status().as_u16() == 416),
            Err(_) => false,
        }
    }
}

struct PickedAudio {
    stream: CachedStream,
    url: String,
    user_agent: String,
    content_length: Option<u64>,
}

fn pick_best_audio(resp: &Value, spec: &ClientSpec) -> Option<PickedAudio> {
    let streaming = resp.get("streamingData")?;
    let lifetime = streaming
        .get("expiresInSeconds")
        .and_then(|v| {
            v.as_str()
                .and_then(|s| s.parse::<i64>().ok())
                .or_else(|| v.as_i64())
        })
        .unwrap_or(21_540);
    let dur = resp.pointer("/videoDetails/lengthSeconds").and_then(|v| {
        v.as_str()
            .and_then(|s| s.parse::<f64>().ok())
            .or_else(|| v.as_f64())
    });

    let mut formats: Vec<&Value> = streaming
        .get("adaptiveFormats")
        .and_then(|v| v.as_array())?
        .iter()
        .filter(|f| {
            let mime = f.get("mimeType").and_then(|v| v.as_str()).unwrap_or("");
            (mime.starts_with("audio/mp4") || mime.starts_with("audio/webm"))
                && f.get("url").and_then(|v| v.as_str()).is_some()
        })
        .collect();

    formats.sort_by_key(|f| {
        let mime = f.get("mimeType").and_then(|v| v.as_str()).unwrap_or("");
        let is_mp4 = if mime.starts_with("audio/mp4") { 1 } else { 0 };
        let br = f.get("bitrate").and_then(|v| v.as_i64()).unwrap_or(0);
        (is_mp4, br)
    });

    let chosen = formats.last().copied()?;
    let url = chosen.get("url")?.as_str()?.to_string();
    let content_length = chosen.get("contentLength").and_then(|v| {
        v.as_str()
            .and_then(|s| s.parse::<u64>().ok())
            .or_else(|| v.as_u64())
    });

    Some(PickedAudio {
        url: url.clone(),
        user_agent: spec.user_agent.to_string(),
        content_length,
        stream: CachedStream {
            url,
            user_agent: spec.user_agent.to_string(),
            duration: dur,
            expires_at: now_unix() + lifetime - 60,
        },
    })
}

fn parse_song_row(item: &Value) -> Option<TrackDto> {
    let video_id = item
        .pointer("/playlistItemData/videoId")
        .or_else(|| item.pointer("/overlay/musicItemThumbnailOverlayRenderer/content/musicPlayButtonRenderer/playNavigationEndpoint/watchEndpoint/videoId"))
        .and_then(|v| v.as_str())?
        .to_string();
    if video_id.len() != 11 {
        return None;
    }

    let cols = item.get("flexColumns").and_then(|v| v.as_array())?;
    let title = cols
        .first()
        .and_then(|c| c.pointer("/musicResponsiveListItemFlexColumnRenderer/text"))
        .map(runs_text)
        .unwrap_or_default()
        .trim()
        .to_string();
    if title.is_empty() {
        return None;
    }

    let meta_runs = cols
        .get(1)
        .and_then(|c| c.pointer("/musicResponsiveListItemFlexColumnRenderer/text/runs"))
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();

    let mut artist = String::new();
    let mut album = String::new();
    let mut duration = 0.0;
    let mut segments: Vec<String> = Vec::new();
    let mut buf = String::new();
    for r in meta_runs {
        let t = r.get("text").and_then(|v| v.as_str()).unwrap_or("");
        if t.trim() == "•" || t.trim() == "·" {
            if !buf.trim().is_empty() {
                segments.push(buf.trim().to_string());
            }
            buf.clear();
        } else {
            buf.push_str(t);
        }
    }
    if !buf.trim().is_empty() {
        segments.push(buf.trim().to_string());
    }

    for seg in &segments {
        if let Some(d) = parse_duration_text(seg) {
            duration = d;
        } else if seg.eq_ignore_ascii_case("Song") || seg.eq_ignore_ascii_case("Video") {
            continue;
        } else if artist.is_empty() {
            artist = seg.clone();
        } else if album.is_empty() && !seg.contains("play") && !seg.contains("view") {
            album = seg.clone();
        }
    }
    if artist.is_empty() {
        artist = "Unknown Artist".to_string();
    }
    if album.is_empty() {
        album = "Single".to_string();
    }
    if duration <= 0.0 {
        duration = 210.0;
    }

    let artwork = item
        .pointer("/thumbnail/musicThumbnailRenderer/thumbnail/thumbnails")
        .and_then(|v| v.as_array())
        .and_then(|arr| arr.last())
        .and_then(|t| t.get("url").and_then(|u| u.as_str()))
        .map(upgrade_yt_thumb);

    Some(TrackDto {
        id: format!("yt-{video_id}"),
        source: "youtube".to_string(),
        source_id: Some(video_id),
        title,
        artist,
        album,
        duration,
        year: None,
        genre: "Music".to_string(),
        moods: vec!["Chill".to_string()],
        plays: 0,
        art_variant: "nightRoad".to_string(),
        accent_colors: [
            "#a78bfa".to_string(),
            "#1e1b4b".to_string(),
            "#22183a".to_string(),
        ],
        artwork_url: artwork,
        audio_url: None,
        stream_resolved: false,
        source_label: "Full".to_string(),
    })
}
