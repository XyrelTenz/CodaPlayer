use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LyricWord {
    pub text: String,
    pub start: f64,
    pub end: f64,
    pub space_after: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LyricLine {
    pub time: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub end: Option<f64>,
    pub text: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub words: Vec<LyricWord>,
    #[serde(default)]
    pub is_backing: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LyricsResponse {
    pub lines: Vec<LyricLine>,
    pub sync: String, // "word" | "line" | "plain"
    pub source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackDto {
    pub id: String,
    pub source: String,
    pub source_id: Option<String>,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub duration: f64,
    pub year: Option<u32>,
    pub genre: String,
    pub moods: Vec<String>,
    pub plays: u64,
    pub art_variant: String,
    pub accent_colors: [String; 3],
    pub artwork_url: Option<String>,
    pub audio_url: Option<String>,
    pub stream_resolved: bool,
    pub source_label: String,
    #[serde(default)]
    pub explicit: bool,
}

/// An artist, album or playlist, to open as a page.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaItem {
    pub kind: String,
    pub id: String,
    pub title: String,
    /// What it is in a word: Artist, Album, EP, Single, Playlist.
    pub label: String,
    pub subtitle: String,
    pub artwork_url: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResults {
    /// The query as it was understood, when that is not how it was typed.
    pub corrected: Option<String>,
    pub top: Option<MediaItem>,
    pub songs: Vec<TrackDto>,
    pub videos: Vec<TrackDto>,
    pub albums: Vec<MediaItem>,
    pub artists: Vec<MediaItem>,
    pub playlists: Vec<MediaItem>,
}

impl SearchResults {
    pub fn has_any(&self) -> bool {
        !(self.songs.is_empty()
            && self.videos.is_empty()
            && self.albums.is_empty()
            && self.artists.is_empty()
            && self.playlists.is_empty())
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Shelf {
    pub title: String,
    pub items: Vec<MediaItem>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaPage {
    pub kind: String,
    pub id: String,
    pub title: String,
    pub label: String,
    pub subtitle: String,
    pub description: Option<String>,
    pub artwork_url: Option<String>,
    pub banner_url: Option<String>,
    pub artist: Option<MediaItem>,
    pub tracks: Vec<TrackDto>,
    pub shelves: Vec<Shelf>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolveResponse {
    pub audio_url: String,
    pub direct_url: String,
    pub user_agent: Option<String>,
    pub artwork_url: Option<String>,
    pub source_label: String,
    pub duration: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthResponse {
    pub ok: bool,
    pub engine: String,
    pub audio: bool,
    /// The desktop tiles windows, so it ignores minimize and maximize requests.
    pub tiles_windows: bool,
    pub ffmpeg: bool,
    pub ffprobe: bool,
    pub yt_dlp: bool,
    pub streaming: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerState {
    pub active: bool,
    pub paused: bool,
    pub current_time: f64,
    pub duration: f64,
    pub buffering: bool,
    pub ended: bool,
    pub volume: f64,
    pub eq_bands: [f64; 10],
    pub normalize: bool,
    pub error: Option<String>,
}

impl Default for PlayerState {
    fn default() -> Self {
        Self {
            active: false,
            paused: true,
            current_time: 0.0,
            duration: 0.0,
            buffering: false,
            ended: false,
            volume: 0.82,
            eq_bands: [0.0; 10],
            normalize: true,
            error: None,
        }
    }
}
