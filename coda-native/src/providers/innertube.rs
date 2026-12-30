mod pages;

use std::collections::HashMap;
use std::sync::Arc;
use std::sync::atomic::{AtomicI64, AtomicUsize, Ordering};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use reqwest::{Client, Response};
use serde_json::{Value, json};
use tokio::sync::RwLock;

use crate::models::TrackDto;

const REST_AFTER_REFUSAL_SECS: i64 = 15 * 60;
/// How long a client that was refused is left alone, even for what the user waits for. Often only
/// the one request was turned down, so songs must not stay silent for long because of it.
const BLOCK_AFTER_REFUSAL_SECS: i64 = 60;
const REST_AFTER_TIMEOUT_SECS: i64 = 2 * 60;
/// How long a song waits for the check that its stream is whole, over an open connection. A refusal
/// comes at once; the end of a good one that YouTube has to fetch first can take seconds.
const WHOLE_CHECK_TIMEOUT: Duration = Duration::from_millis(500);
/// How long it waits for the start of its stream, which the player needs in any case.
const START_CHECK_TIMEOUT: Duration = Duration::from_secs(3);
/// How long the visitor ID is kept after another one did not help either: it is the song then.
const KEEP_VISITOR_SECS: i64 = 5 * 60;
/// How many visitor IDs a song is asked for with while its stream is cut short. About one in four
/// new ones gets such streams, and nothing but another one helps.
const VISITORS_PER_SONG: usize = 4;

#[derive(Clone)]
pub struct InnerTube {
    http: Client,
    /// Opens a connection for each request. Slower, so only for what was refused on one in use.
    http_anew: Client,
    visitor_data: Arc<RwLock<Option<String>>>,
    own_visitors: Arc<RwLock<HashMap<&'static str, String>>>,
    stream_cache: Arc<RwLock<HashMap<String, CachedStream>>>,
    preferred_client: Arc<AtomicUsize>,
    /// By client: until when it is not used, after a refusal.
    blocked_until: Arc<RwLock<HashMap<&'static str, i64>>>,
    rests_until: Arc<AtomicI64>,
    slow_until: Arc<AtomicI64>,
    keep_visitor_until: Arc<AtomicI64>,
}

/// What came of asking for a song's stream.
enum Answer {
    Stream(PickedAudio),
    /// Turned down: another visitor ID may get it.
    Refused,
    /// Only the first part of the stream is there: the visitor ID is a bad one.
    CutShort,
    Nothing,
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
        let http_anew = Client::builder()
            .pool_max_idle_per_host(0)
            .build()
            .unwrap_or_else(|_| http.clone());
        Self {
            http,
            http_anew,
            visitor_data: Arc::new(RwLock::new(None)),
            own_visitors: Arc::new(RwLock::new(HashMap::new())),
            stream_cache: Arc::new(RwLock::new(HashMap::new())),
            preferred_client: Arc::new(AtomicUsize::new(0)),
            blocked_until: Arc::new(RwLock::new(HashMap::new())),
            rests_until: Arc::new(AtomicI64::new(0)),
            slow_until: Arc::new(AtomicI64::new(0)),
            keep_visitor_until: Arc::new(AtomicI64::new(0)),
        }
    }

    /// Whether requests as this client were turned down a moment ago, so that none are sent.
    async fn is_blocked(&self, spec: &ClientSpec) -> bool {
        let until = self.blocked_until.read().await.get(spec.name).copied();
        until.is_some_and(|at| now_unix() < at)
    }

    /// Whether to send only what the user is waiting for: it refused or was too slow lately.
    pub fn resting(&self) -> bool {
        let now = now_unix();
        now < self.rests_until.load(Ordering::Relaxed)
            || now < self.slow_until.load(Ordering::Relaxed)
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

    /// Has the next request ask for a new visitor ID, unless `refused` was replaced already.
    async fn forget_visitor(&self, spec: &ClientSpec, refused: Option<&str>) {
        let mut visitors = self.own_visitors.write().await;
        if visitors.get(spec.name).map(String::as_str) == refused {
            visitors.remove(spec.name);
        }
    }

    async fn post_inner(
        &self,
        endpoint: &str,
        spec: &ClientSpec,
        body: Value,
        visitor: Option<&str>,
    ) -> Result<Value, String> {
        if self.is_blocked(spec).await {
            return Err("refused lately".to_string());
        }
        let resp = self.send(&self.http, endpoint, spec, body, visitor).await?;
        if matches!(resp.status().as_u16(), 403 | 429) {
            self.note_refusal(spec).await;
        }
        if !resp.status().is_success() {
            return Err(format!("HTTP {}", resp.status().as_u16()));
        }
        resp.json::<Value>().await.map_err(|e| e.to_string())
    }

    async fn note_refusal(&self, spec: &ClientSpec) {
        let now = now_unix();
        self.rests_until
            .store(now + REST_AFTER_REFUSAL_SECS, Ordering::Relaxed);
        self.blocked_until
            .write()
            .await
            .insert(spec.name, now + BLOCK_AFTER_REFUSAL_SECS);
    }

    async fn send(
        &self,
        http: &Client,
        endpoint: &str,
        spec: &ClientSpec,
        mut body: Value,
        visitor: Option<&str>,
    ) -> Result<Response, String> {
        let url = format!(
            "{}/youtubei/v1/{endpoint}?prettyPrint=false",
            spec.api_origin
        );
        if let Some(obj) = body.as_object_mut() {
            obj.insert("context".into(), build_context(spec, visitor));
        }

        let mut req = http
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

        req.json(&body).send().await.map_err(|e| {
            if e.is_timeout() {
                self.slow_until
                    .store(now_unix() + REST_AFTER_TIMEOUT_SECS, Ordering::Relaxed);
            }
            e.to_string()
        })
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
                if let Some(dto) = pages::row_track(item) {
                    out.push(dto);
                    if out.len() >= limit {
                        return out;
                    }
                }
            }
        }
        out
    }

    /// Where a video's sound streams from. `failed`: what was found last did not play, so another
    /// is looked for, from the other client first.
    pub async fn resolve_stream(&self, video_id: &str, failed: bool) -> Option<CachedStream> {
        let now = now_unix();
        let known = self.stream_cache.read().await.get(video_id).cloned();
        if let Some(cached) = &known
            && cached.expires_at > now
            && !failed
        {
            return known;
        }

        let clients = [VISION_OS, IPAD_OS];
        let pref = match known.filter(|_| failed) {
            Some(cached) if cached.user_agent == clients[0].user_agent => 1,
            Some(_) => 0,
            None => self.preferred_client.load(Ordering::Relaxed).min(1),
        };
        // It played no further than its first part, which is what a refused visitor ID gets
        if failed && pref == 1 {
            let visitor = self.own_visitors.read().await.get(clients[0].name).cloned();
            self.forget_visitor(&clients[0], visitor.as_deref()).await;
        }
        for idx in [pref, 1 - pref] {
            let Some(picked) = self.ask_for_stream(&clients[idx], video_id).await else {
                continue;
            };
            self.preferred_client.store(idx, Ordering::Relaxed);
            let mut cache = self.stream_cache.write().await;
            cache.retain(|_, v| v.expires_at > now);
            cache.insert(video_id.to_string(), picked.stream.clone());
            return Some(picked.stream);
        }
        None
    }

    /// Asks as one client. YouTube serves some visitor IDs badly for as long as they are used, so
    /// where the client has its own, a refusal is tried once more with a new one, and a stream that
    /// is cut short with a few. That goes over a new connection, since at times it is the connection
    /// that is refused.
    async fn ask_for_stream(&self, spec: &ClientSpec, video_id: &str) -> Option<PickedAudio> {
        if self.is_blocked(spec).await {
            return None;
        }
        let keeps =
            !spec.own_visitor_id || now_unix() < self.keep_visitor_until.load(Ordering::Relaxed);
        let mut refused = false;
        for asked in 1..=VISITORS_PER_SONG {
            let visitor = self.visitor_for(spec).await;
            let last = refused || keeps;
            let http = if asked > 1 {
                &self.http_anew
            } else {
                &self.http
            };
            match self
                .ask_once(http, spec, video_id, visitor.as_deref(), last)
                .await
            {
                Answer::Stream(picked) => return Some(picked),
                // Kept, it would leave the songs after this one silent too
                Answer::CutShort if spec.own_visitor_id => {
                    self.forget_visitor(spec, visitor.as_deref()).await;
                }
                Answer::Refused if !last => {
                    refused = true;
                    self.forget_visitor(spec, visitor.as_deref()).await;
                }
                Answer::Refused if refused => {
                    self.keep_visitor_until
                        .store(now_unix() + KEEP_VISITOR_SECS, Ordering::Relaxed);
                    return None;
                }
                _ => return None,
            }
        }
        None
    }

    async fn ask_once(
        &self,
        http: &Client,
        spec: &ClientSpec,
        video_id: &str,
        visitor: Option<&str>,
        last: bool,
    ) -> Answer {
        let body = json!({
            "videoId": video_id,
            "contentCheckOk": true,
            "racyCheckOk": true,
        });
        let Ok(resp) = self.send(http, "player", spec, body, visitor).await else {
            return Answer::Nothing;
        };
        match resp.status().as_u16() {
            200 => {}
            403 | 429 => {
                if last {
                    self.note_refusal(spec).await;
                }
                return Answer::Refused;
            }
            400 => return Answer::Refused,
            _ => return Answer::Nothing,
        }
        let Ok(resp) = resp.json::<Value>().await else {
            return Answer::Nothing;
        };
        match resp
            .pointer("/playabilityStatus/status")
            .and_then(|v| v.as_str())
        {
            Some("OK") => {}
            // The video is gone
            Some("ERROR") => return Answer::Nothing,
            _ => return Answer::Refused,
        }
        let Some(picked) = pick_best_audio(&resp, spec) else {
            return Answer::Nothing;
        };
        if self
            .is_cut_short(&picked.url, &picked.user_agent, picked.content_length)
            .await
        {
            return Answer::CutShort;
        }
        Answer::Stream(picked)
    }

    /// Whether a stream is refused, or stops before the song does. No answer in time is no reason
    /// to leave it.
    async fn is_cut_short(&self, url: &str, ua: &str, size: Option<u64>) -> bool {
        let later = size
            .map(|s| (s * 4 / 5).max(1_048_576).min(s.saturating_sub(1)))
            .unwrap_or(1_572_864);
        // The start first: a phone may take longer to connect than a refusal is waited for
        for (byte, timeout) in [(0, START_CHECK_TIMEOUT), (later, WHOLE_CHECK_TIMEOUT)] {
            let answer = self
                .http
                .get(url)
                .header("User-Agent", ua)
                .header("Range", format!("bytes={byte}-{byte}"))
                .timeout(timeout)
                .send()
                .await;
            let Ok(answer) = answer else {
                return false;
            };
            let status = answer.status();
            if !status.is_success() {
                return size.is_some() || status.as_u16() != 416;
            }
            // Read to its end, the connection is there for the next one
            if byte == 0 && answer.content_length().is_some_and(|n| n < 1024) {
                let _ = answer.bytes().await;
            }
        }
        false
    }
}

struct PickedAudio {
    stream: CachedStream,
    url: String,
    user_agent: String,
    content_length: Option<u64>,
}

/// The address to give the player. Without a range YouTube sends a song at about twice the speed
/// it plays at, so it takes seconds to start; Android's player asks for none, and has it here.
fn playable_url(url: &str, content_length: Option<u64>) -> String {
    match content_length {
        Some(size) if cfg!(target_os = "android") && size > 0 => {
            format!("{url}&range=0-{}", size - 1)
        }
        _ => url.to_string(),
    }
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
            url: playable_url(&url, content_length),
            user_agent: spec.user_agent.to_string(),
            duration: dur,
            expires_at: now_unix() + lifetime - 60,
        },
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn a_refusal_blocks_only_the_client_that_was_refused() {
        let innertube = InnerTube::new(Client::new());
        let mut blocked = innertube.blocked_until.write().await;
        blocked.insert(WEB_REMIX.name, now_unix() + BLOCK_AFTER_REFUSAL_SECS);
        blocked.insert(IPAD_OS.name, now_unix() - 1);
        drop(blocked);
        assert!(innertube.is_blocked(&WEB_REMIX).await);
        assert!(!innertube.is_blocked(&VISION_OS).await);
        assert!(!innertube.is_blocked(&IPAD_OS).await);
    }

    /// A stand-in for YouTube. `answer` gets the visitor ID (or the path of a stream) and how many
    /// requests came before on the connection, and gives a status and a body.
    async fn fake_youtube(
        answer: impl Fn(&str, &str, usize) -> (u16, String) + Send + Sync + 'static,
    ) -> ClientSpec {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let origin: &'static str =
            Box::leak(format!("http://{}", listener.local_addr().unwrap()).into_boxed_str());
        let answer = Arc::new(answer);
        tokio::spawn(async move {
            while let Ok((mut socket, _)) = listener.accept().await {
                let answer = answer.clone();
                tokio::spawn(async move {
                    let mut served = 0;
                    let mut got = Vec::new();
                    let mut part = [0; 4096];
                    while let Ok(n) = socket.read(&mut part).await {
                        if n == 0 {
                            break;
                        }
                        got.extend_from_slice(&part[..n]);
                        let text = String::from_utf8_lossy(&got).to_string();
                        let Some((head, body)) = text.split_once("\r\n\r\n") else {
                            continue;
                        };
                        let header = |name: &str| {
                            head.lines()
                                .filter_map(|l| l.split_once(": "))
                                .find(|(key, _)| key.eq_ignore_ascii_case(name))
                                .map(|(_, value)| value.to_string())
                        };
                        let size = header("content-length").and_then(|v| v.parse().ok());
                        if body.len() < size.unwrap_or(0) {
                            continue;
                        }
                        let path = head.split(' ').nth(1).unwrap_or_default();
                        let visitor = header("x-goog-visitor-id").unwrap_or_default();
                        let (status, reply) = answer(path, &visitor, served);
                        let reply = reply.replace("ORIGIN", origin);
                        let reply = format!(
                            "HTTP/1.1 {status} X\r\nContent-Length: {}\r\n\r\n{reply}",
                            reply.len(),
                        );
                        let _ = socket.write_all(reply.as_bytes()).await;
                        served += 1;
                        got.clear();
                    }
                });
            }
        });
        ClientSpec {
            api_origin: origin,
            ..VISION_OS
        }
    }

    fn song(path: &str) -> String {
        json!({
            "playabilityStatus": { "status": "OK" },
            "streamingData": { "adaptiveFormats": [{
                "url": format!("ORIGIN{path}"),
                "mimeType": "audio/mp4",
                "bitrate": 128000,
                "contentLength": "3000000",
            }] },
        })
        .to_string()
    }

    /// Gives out the visitor IDs v0, v1, ...
    fn visitors() -> impl Fn() -> String {
        let given = AtomicUsize::new(0);
        move || {
            let id = format!("v{}", given.fetch_add(1, Ordering::Relaxed));
            json!({ "responseContext": { "visitorData": id } }).to_string()
        }
    }

    #[tokio::test]
    async fn a_visitor_whose_songs_are_cut_short_is_replaced() {
        let next = visitors();
        let spec = fake_youtube(move |path, visitor, _| {
            if path.contains("visitor_id") {
                (200, next())
            } else if path.contains("player") {
                (200, song(if visitor == "v0" { "/cut" } else { "/whole" }))
            } else {
                (if path == "/cut" { 403 } else { 206 }, "x".into())
            }
        })
        .await;
        let innertube = InnerTube::new(Client::new());
        let found = innertube.ask_for_stream(&spec, "song").await.unwrap();
        assert!(found.url.ends_with("/whole"));
        assert_eq!(innertube.visitor_for(&spec).await.unwrap(), "v1");
    }

    #[tokio::test]
    async fn bad_visitors_in_a_row_leave_no_song_silent() {
        let next = visitors();
        let spec = fake_youtube(move |path, visitor, _| {
            if path.contains("visitor_id") {
                (200, next())
            } else if path.contains("player") {
                (200, song(if visitor == "v3" { "/whole" } else { "/cut" }))
            } else {
                (if path == "/cut" { 403 } else { 206 }, "x".into())
            }
        })
        .await;
        let innertube = InnerTube::new(Client::new());
        // Also while a song that nobody gets has the visitor ID kept
        innertube
            .keep_visitor_until
            .store(now_unix() + 60, Ordering::Relaxed);
        let found = innertube.ask_for_stream(&spec, "song").await.unwrap();
        assert!(found.url.ends_with("/whole"));
        assert_eq!(innertube.visitor_for(&spec).await.unwrap(), "v3");
    }

    #[tokio::test]
    async fn a_song_cut_short_for_everyone_is_given_up_without_keeping_a_bad_visitor() {
        let next = visitors();
        let spec = fake_youtube(move |path, _, _| {
            if path.contains("visitor_id") {
                (200, next())
            } else if path.contains("player") {
                (200, song("/cut"))
            } else {
                (403, String::new())
            }
        })
        .await;
        let innertube = InnerTube::new(Client::new());
        assert!(innertube.ask_for_stream(&spec, "song").await.is_none());
        assert_eq!(innertube.visitor_for(&spec).await.unwrap(), "v4");
        assert!(!innertube.is_blocked(&spec).await);
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn a_refusal_is_not_missed_while_the_phone_connects() {
        let next = visitors();
        let asked = AtomicUsize::new(0);
        let spec = fake_youtube(move |path, visitor, _| {
            if path.contains("visitor_id") {
                return (200, next());
            }
            if path.contains("player") {
                return (200, song(if visitor == "v0" { "/cut" } else { "/whole" }));
            }
            // The first answer takes as long as connecting does; the start is there in any case
            if path == "/cut" && asked.fetch_add(1, Ordering::Relaxed) > 0 {
                return (403, String::new());
            }
            if path == "/cut" {
                std::thread::sleep(WHOLE_CHECK_TIMEOUT * 2);
            }
            (206, "x".into())
        })
        .await;
        let innertube = InnerTube::new(Client::new());
        let found = innertube.ask_for_stream(&spec, "song").await.unwrap();
        assert!(found.url.ends_with("/whole"));
    }

    #[tokio::test]
    async fn a_song_nobody_gets_does_not_use_up_visitors() {
        let next = visitors();
        let spec = fake_youtube(move |path, _, _| {
            if path.contains("visitor_id") {
                (200, next())
            } else {
                let no = json!({ "playabilityStatus": { "status": "UNPLAYABLE" } });
                (200, no.to_string())
            }
        })
        .await;
        let innertube = InnerTube::new(Client::new());
        for _ in 0..3 {
            assert!(innertube.ask_for_stream(&spec, "song").await.is_none());
        }
        assert_eq!(innertube.visitor_for(&spec).await.unwrap(), "v1");
        assert!(!innertube.is_blocked(&spec).await);
    }

    #[tokio::test]
    async fn a_refusal_on_a_connection_in_use_is_tried_on_a_new_one() {
        let next = visitors();
        let spec = fake_youtube(move |path, _, served| {
            if path.contains("visitor_id") {
                (200, next())
            } else if path.contains("player") {
                (if served > 0 { 403 } else { 200 }, song("/whole"))
            } else {
                (206, "x".into())
            }
        })
        .await;
        let innertube = InnerTube::new(Client::new());
        assert!(innertube.ask_for_stream(&spec, "song").await.is_some());
        assert!(!innertube.is_blocked(&spec).await);
        assert!(!innertube.resting());
    }
}
