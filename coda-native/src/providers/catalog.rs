use std::collections::HashMap;
use std::time::Duration;

use reqwest::Client;
use serde::Deserialize;
use tokio::process::Command;

use crate::lyrics::norm;
use crate::models::TrackDto;

pub const AUDIUS_BASE: &str = "https://api.audius.co/v1";
pub const AUDIUS_APP: &str = "CodaPlayer";
const ITUNES_BASE: &str = "https://itunes.apple.com";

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

pub fn wrap_proxy(direct_url: &str) -> String {
    direct_url.to_string()
}

pub fn urlencoding(input: &str) -> String {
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

pub struct FoundStream {
    pub url: String,
    pub duration: Option<f64>,
}

pub async fn resolve_via_ytdlp(query: &str) -> Option<FoundStream> {
    let mut cmd = Command::new("yt-dlp");
    cmd.args([
        "-f",
        "bestaudio[ext=m4a]/bestaudio",
        "--print",
        "%(duration)s",
        "--print",
        "%(url)s",
        "--no-warnings",
        "--",
        query,
    ])
    .kill_on_drop(true);
    let out = tokio::time::timeout(Duration::from_secs(20), cmd.output())
        .await
        .ok()?
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout);
    let mut lines = text.lines().map(str::trim);
    let duration = lines.next()?.parse().ok();
    let url = lines.next()?.to_string();
    url.starts_with("http")
        .then_some(FoundStream { url, duration })
}

pub async fn fetch_audius_trending(client: &Client, limit: usize) -> Vec<TrackDto> {
    let resp = client
        .get(format!("{AUDIUS_BASE}/tracks/trending"))
        .query(&[("app_name", AUDIUS_APP), ("limit", &limit.to_string())])
        .timeout(Duration::from_secs(5))
        .send()
        .await;
    let Ok(r) = resp else { return Vec::new() };
    let Ok(body) = r.json::<AudiusList>().await else {
        return Vec::new();
    };
    body.data.into_iter().filter_map(map_audius).collect()
}

pub async fn search_audius(client: &Client, query: &str, limit: usize) -> Vec<TrackDto> {
    let resp = client
        .get(format!("{AUDIUS_BASE}/tracks/search"))
        .query(&[
            ("query", query),
            ("app_name", AUDIUS_APP),
            ("limit", &limit.to_string()),
        ])
        .timeout(Duration::from_secs(4))
        .send()
        .await;
    let Ok(r) = resp else { return Vec::new() };
    let Ok(body) = r.json::<AudiusList>().await else {
        return Vec::new();
    };
    body.data.into_iter().filter_map(map_audius).collect()
}

pub async fn search_itunes(client: &Client, query: &str, limit: usize) -> Vec<TrackDto> {
    let resp = client
        .get(format!("{ITUNES_BASE}/search"))
        .query(&[
            ("term", query),
            ("entity", "song"),
            ("limit", &limit.to_string()),
        ])
        .timeout(Duration::from_secs(4))
        .send()
        .await;
    let Ok(r) = resp else { return Vec::new() };
    let Ok(body) = r.json::<ItunesList>().await else {
        return Vec::new();
    };
    body.results.into_iter().filter_map(map_itunes).collect()
}

/// The song uploaded by the artist themself: a title alone also matches other people's songs.
pub fn pick_by_artist<'a>(
    candidates: &'a [TrackDto],
    title: &str,
    artist: &str,
) -> Option<&'a TrackDto> {
    candidates
        .iter()
        .find(|c| norm(&c.title) == norm(title) && norm(&c.artist) == norm(artist))
}

pub fn pick_best_track_match<'a>(
    candidates: &'a [TrackDto],
    target_title: &str,
    target_artist: &str,
) -> Option<&'a TrackDto> {
    let tt = norm(target_title);
    let ta = norm(target_artist);
    // Backwards, as the last of equal scores wins: the search's own first pick is the better one
    candidates
        .iter()
        .rev()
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
            } else {
                // The same title by somebody else is another song
                return None;
            }
            Some((score, c))
        })
        .max_by_key(|(s, _)| *s)
        .filter(|(s, _)| *s >= 100)
        .map(|(_, c)| c)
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
        stream_resolved: false,
        source_label: "Full".to_string(),
        explicit: false,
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
    artwork_url100: Option<String>,
}

fn map_itunes(item: ItunesTrack) -> Option<TrackDto> {
    let tid = item.track_id?;
    let title = item.track_name?.trim().to_string();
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
        audio_url: None,
        stream_resolved: false,
        source_label: "Full".to_string(),
        explicit: false,
    })
}
