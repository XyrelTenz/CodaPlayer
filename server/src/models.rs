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
    pub is_preview: bool,
    pub stream_resolved: bool,
    pub source_label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolveResponse {
    pub audio_url: String,
    pub direct_url: String,
    pub user_agent: Option<String>,
    pub artwork_url: Option<String>,
    pub is_preview: bool,
    pub source_label: String,
    pub duration: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthResponse {
    pub ok: bool,
    pub engine: String,
    pub audio: bool,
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

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoadRequest {
    pub url: String,
    pub start_at: Option<f64>,
    pub volume: Option<f64>,
    pub user_agent: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PauseRequest {
    pub paused: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SeekRequest {
    pub seconds: f64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VolumeRequest {
    pub volume: f64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EqRequest {
    pub bands: Vec<f64>,
    pub normalize: Option<bool>,
}
