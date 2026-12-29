use std::io::Write;
use std::os::fd::OwnedFd;
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::{Arc, LazyLock};
use std::time::{Duration, Instant};

use serde_json::{Value, json};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::UnixStream;
use tokio::process::{Child, Command};
use tokio::sync::Mutex;

use crate::models::PlayerState;

const EQ_FREQS: [u32; 10] = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
/// One socket per process, so that two running copies do not take over each other's player.
static MPV_SOCKET: LazyLock<String> = LazyLock::new(|| {
    let dir = std::env::var("XDG_RUNTIME_DIR").unwrap_or_else(|_| "/tmp".to_string());
    format!("{dir}/codaplayer-mpv-{}.sock", std::process::id())
});

#[derive(Clone)]
pub struct MpvEngine {
    pub available: bool,
    inner: Arc<Mutex<MpvInner>>,
}

struct MpvInner {
    child: Option<Child>,
    /// mpv quits once this closes, which it does however the app ends, a crash included.
    lifeline: Option<OwnedFd>,
    state: PlayerState,
    last_seen: Instant,
}

fn build_af_filter(bands: &[f64; 10], normalize: bool) -> String {
    let mut filters = Vec::with_capacity(11);
    for (freq, gain) in EQ_FREQS.iter().zip(bands.iter()) {
        if gain.abs() > 0.05 {
            let clamped = gain.clamp(-12.0, 12.0);
            filters.push(format!("equalizer=f={freq}:t=q:w=1.25:g={clamped:.1}"));
        }
    }
    if normalize {
        // Near-zero-latency peak limiter keeps lyric sync aligned with audible output.
        filters.push("alimiter=limit=0.95:attack=5:release=50".to_string());
    }
    if filters.is_empty() {
        String::new()
    } else {
        format!("lavfi=[{}]", filters.join(","))
    }
}

impl MpvEngine {
    pub fn new(available: bool) -> Self {
        Self {
            available,
            inner: Arc::new(Mutex::new(MpvInner {
                child: None,
                lifeline: None,
                state: PlayerState::default(),
                last_seen: Instant::now(),
            })),
        }
    }

    async fn ensure_running(&self) -> Result<(), String> {
        if !self.available {
            return Err("mpv is not installed".to_string());
        }
        let mut inner = self.inner.lock().await;
        if let Some(child) = inner.child.as_mut()
            && child.try_wait().ok().flatten().is_none()
            && PathBuf::from(MPV_SOCKET.as_str()).exists()
        {
            return Ok(());
        }

        let _ = tokio::fs::remove_file(MPV_SOCKET.as_str()).await;
        let (mut ours, theirs) =
            std::os::unix::net::UnixStream::pair().map_err(|e| format!("No mpv socket: {e}"))?;
        // Nobody reads this end, so mpv must not fill it with events
        ours.write_all(b"{\"command\":[\"disable_event\",\"all\"]}\n")
            .map_err(|e| format!("No mpv socket: {e}"))?;
        let child = Command::new("mpv")
            .args([
                "--no-video",
                "--no-terminal",
                "--ytdl=no",
                "--idle=yes",
                "--force-window=no",
                "--ao=pipewire,pulse,alsa",
                "--cache=yes",
                "--demuxer-readahead-secs=10",
                "--audio-client-name=CodaPlayer",
                "--volume-max=100",
                "--input-ipc-client=fd://0",
                &format!("--input-ipc-server={}", *MPV_SOCKET),
            ])
            .stdin(OwnedFd::from(theirs))
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .kill_on_drop(true)
            .spawn()
            .map_err(|e| format!("Failed to spawn mpv: {e}"))?;

        inner.child = Some(child);
        inner.lifeline = Some(ours.into());
        drop(inner);

        for _ in 0..100 {
            if UnixStream::connect(MPV_SOCKET.as_str()).await.is_ok() {
                return Ok(());
            }
            tokio::time::sleep(Duration::from_millis(15)).await;
        }
        Err("Timed out connecting to mpv IPC socket".to_string())
    }

    async fn send_cmd(&self, command: Value) -> Result<Value, String> {
        self.ensure_running().await?;
        let mut stream = UnixStream::connect(MPV_SOCKET.as_str())
            .await
            .map_err(|e| format!("IPC connect failed: {e}"))?;
        let mut line =
            serde_json::to_string(&json!({ "command": command })).map_err(|e| e.to_string())?;
        line.push('\n');
        stream
            .write_all(line.as_bytes())
            .await
            .map_err(|e| format!("IPC write failed: {e}"))?;

        let mut reader = BufReader::new(stream);
        let mut buf = String::new();
        for _ in 0..8 {
            buf.clear();
            let n = tokio::time::timeout(Duration::from_millis(600), reader.read_line(&mut buf))
                .await
                .map_err(|_| "IPC read timeout".to_string())?
                .map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            if let Ok(val) = serde_json::from_str::<Value>(&buf)
                && val.get("error").is_some()
            {
                return Ok(val);
            }
        }
        Ok(json!({ "error": "no-response" }))
    }

    async fn get_props_batch(&self, names: &[&str]) -> Vec<Option<Value>> {
        let mut results = vec![None; names.len()];
        if self.ensure_running().await.is_err() {
            return results;
        }
        let Ok(mut stream) = UnixStream::connect(MPV_SOCKET.as_str()).await else {
            return results;
        };
        let mut payload = String::new();
        for (i, name) in names.iter().enumerate() {
            if let Ok(s) = serde_json::to_string(&json!({
                "command": ["get_property", name],
                "request_id": i + 1,
            })) {
                payload.push_str(&s);
                payload.push('\n');
            }
        }
        if stream.write_all(payload.as_bytes()).await.is_err() {
            return results;
        }

        let mut reader = BufReader::new(stream);
        let mut buf = String::new();
        let mut remaining = names.len();
        for _ in 0..(names.len() * 4) {
            if remaining == 0 {
                break;
            }
            buf.clear();
            let Ok(Ok(n)) =
                tokio::time::timeout(Duration::from_millis(250), reader.read_line(&mut buf)).await
            else {
                break;
            };
            if n == 0 {
                break;
            }
            let Ok(val) = serde_json::from_str::<Value>(&buf) else {
                continue;
            };
            let Some(req_id) = val.get("request_id").and_then(|v| v.as_u64()) else {
                continue;
            };
            let idx = req_id as usize;
            if idx >= 1 && idx <= names.len() && results[idx - 1].is_none() {
                remaining -= 1;
                if val.get("error").and_then(|v| v.as_str()) == Some("success") {
                    results[idx - 1] = val.get("data").cloned();
                }
            }
        }
        results
    }

    async fn send_cmds_batch(&self, commands: &[Value]) -> Result<Vec<Option<Value>>, String> {
        self.ensure_running().await?;
        let mut stream = UnixStream::connect(MPV_SOCKET.as_str())
            .await
            .map_err(|e| format!("IPC connect failed: {e}"))?;
        let mut payload = String::new();
        for (i, command) in commands.iter().enumerate() {
            let s = serde_json::to_string(&json!({
                "command": command,
                "request_id": i + 1,
            }))
            .map_err(|e| e.to_string())?;
            payload.push_str(&s);
            payload.push('\n');
        }
        stream
            .write_all(payload.as_bytes())
            .await
            .map_err(|e| format!("IPC write failed: {e}"))?;

        let mut results = vec![None; commands.len()];
        let mut remaining = commands.len();
        let mut reader = BufReader::new(stream);
        let mut buf = String::new();
        let deadline = Instant::now() + Duration::from_millis(800);
        while remaining > 0 {
            let left = deadline.saturating_duration_since(Instant::now());
            if left.is_zero() {
                break;
            }
            buf.clear();
            let n = tokio::time::timeout(left, reader.read_line(&mut buf))
                .await
                .map_err(|_| "IPC read timeout".to_string())?
                .map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            let Ok(val) = serde_json::from_str::<Value>(&buf) else {
                continue;
            };
            let Some(req_id) = val.get("request_id").and_then(|v| v.as_u64()) else {
                continue;
            };
            let idx = req_id as usize;
            if idx >= 1 && idx <= commands.len() && results[idx - 1].is_none() {
                remaining -= 1;
                results[idx - 1] = Some(val);
            }
        }
        Ok(results)
    }

    pub async fn load(
        &self,
        url: &str,
        start_at: f64,
        volume: f64,
        user_agent: Option<&str>,
    ) -> Result<PlayerState, String> {
        let vol = (volume.clamp(0.0, 1.0) * 100.0).round();
        let ua = user_agent
            .filter(|s| !s.is_empty())
            .unwrap_or(crate::config::USER_AGENT);
        let (bands, normalize) = {
            let inner = self.inner.lock().await;
            (inner.state.eq_bands, inner.state.normalize)
        };
        let af = build_af_filter(&bands, normalize);
        // A seek is refused until the file is open, so the place to start at is set ahead of it
        let start = if start_at > 0.25 {
            start_at.to_string()
        } else {
            "none".to_string()
        };

        // Pipeline pre-load state and loadfile over a single IPC connection.
        let batch = self
            .send_cmds_batch(&[
                json!(["set_property", "volume", vol]),
                json!(["set_property", "user-agent", ua]),
                json!(["set_property", "af", af]),
                json!(["set_property", "pause", false]),
                json!(["set_property", "start", start]),
                json!(["loadfile", url, "replace"]),
            ])
            .await?;
        let load_res = batch.get(5).and_then(|v| v.as_ref());
        if let Some(err) = load_res
            .and_then(|r| r.get("error"))
            .and_then(|v| v.as_str())
            && err != "success"
        {
            return Err(format!("mpv loadfile error: {err}"));
        }
        let mut inner = self.inner.lock().await;
        inner.state.active = true;
        inner.state.paused = false;
        inner.state.buffering = true;
        inner.state.ended = false;
        inner.state.current_time = start_at.max(0.0);
        inner.state.volume = volume.clamp(0.0, 1.0);
        inner.state.error = None;
        inner.last_seen = Instant::now();
        Ok(inner.state.clone())
    }

    pub async fn set_paused(&self, paused: bool) -> Result<PlayerState, String> {
        let _ = self
            .send_cmd(json!(["set_property", "pause", paused]))
            .await?;
        let mut inner = self.inner.lock().await;
        inner.state.paused = paused;
        inner.last_seen = Instant::now();
        drop(inner);
        Ok(self.snapshot().await)
    }

    pub async fn stop(&self) -> Result<PlayerState, String> {
        if self.available && PathBuf::from(MPV_SOCKET.as_str()).exists() {
            let _ = self.send_cmd(json!(["stop"])).await;
        }
        let mut inner = self.inner.lock().await;
        inner.state.active = false;
        inner.state.paused = true;
        inner.state.buffering = false;
        inner.state.ended = false;
        inner.state.current_time = 0.0;
        inner.last_seen = Instant::now();
        Ok(inner.state.clone())
    }

    pub async fn seek(&self, seconds: f64) -> Result<PlayerState, String> {
        let clamped = seconds.max(0.0);
        let res = self.send_cmd(json!(["seek", clamped, "absolute"])).await?;
        if res.get("error").and_then(|v| v.as_str()) != Some("success") {
            // Refused as the file is still being opened: have it start there instead
            let start = json!(["set_property", "start", clamped.to_string()]);
            let _ = self.send_cmd(start).await;
        }
        let mut inner = self.inner.lock().await;
        inner.state.current_time = clamped;
        inner.last_seen = Instant::now();
        drop(inner);
        Ok(self.snapshot().await)
    }

    pub async fn set_volume(&self, volume: f64) -> Result<PlayerState, String> {
        let clamped = volume.clamp(0.0, 1.0);
        let _ = self
            .send_cmd(json!(["set_property", "volume", (clamped * 100.0).round()]))
            .await?;
        let mut inner = self.inner.lock().await;
        inner.state.volume = clamped;
        inner.last_seen = Instant::now();
        drop(inner);
        Ok(self.snapshot().await)
    }

    pub async fn set_eq(
        &self,
        bands: &[f64],
        normalize: Option<bool>,
    ) -> Result<PlayerState, String> {
        let mut next = [0.0; 10];
        for (i, slot) in next.iter_mut().enumerate() {
            *slot = bands.get(i).copied().unwrap_or(0.0).clamp(-12.0, 12.0);
        }
        let norm = {
            let mut inner = self.inner.lock().await;
            inner.state.eq_bands = next;
            if let Some(n) = normalize {
                inner.state.normalize = n;
            }
            inner.last_seen = Instant::now();
            inner.state.normalize
        };
        let af = build_af_filter(&next, norm);
        let _ = self.send_cmd(json!(["set_property", "af", af])).await;
        Ok(self.snapshot().await)
    }

    pub async fn snapshot(&self) -> PlayerState {
        let active = {
            let mut inner = self.inner.lock().await;
            inner.last_seen = Instant::now();
            inner.state.active
        };
        if !self.available || !active {
            return self.inner.lock().await.state.clone();
        }
        let vals = self
            .get_props_batch(&[
                // The sample being heard now; `time-pos` is only as fresh as mpv's last loop.
                "audio-pts",
                "time-pos",
                "duration",
                "pause",
                "paused-for-cache",
                "idle-active",
                "core-idle",
            ])
            .await;
        let pos = vals[0]
            .as_ref()
            .or(vals[1].as_ref())
            .and_then(|v| v.as_f64());
        let dur = vals[2].as_ref().and_then(|v| v.as_f64());
        let paused = vals[3].as_ref().and_then(|v| v.as_bool());
        let cache_buff = vals[4].as_ref().and_then(|v| v.as_bool());
        let idle = vals[5].as_ref().and_then(|v| v.as_bool());
        let core_idle = vals[6].as_ref().and_then(|v| v.as_bool());

        let mut inner = self.inner.lock().await;
        if let Some(p) = pos {
            inner.state.current_time = p.max(0.0);
        }
        if let Some(d) = dur
            && d.is_finite()
            && d > 0.0
        {
            inner.state.duration = d;
        }
        if let Some(p) = paused {
            inner.state.paused = p;
        }
        let is_buffering = cache_buff == Some(true)
            || (core_idle == Some(true) && !inner.state.paused && idle != Some(true));
        inner.state.buffering = is_buffering;
        if idle == Some(true) && inner.state.active && !inner.state.paused {
            inner.state.ended = true;
            inner.state.paused = true;
        }
        inner.state.clone()
    }

    pub async fn shutdown(&self) {
        let mut inner = self.inner.lock().await;
        if let Some(mut child) = inner.child.take() {
            let _ = child.kill().await;
        }
        inner.lifeline = None;
        let _ = tokio::fs::remove_file(MPV_SOCKET.as_str()).await;
    }
}
