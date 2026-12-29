use std::process::Stdio;

pub const USER_AGENT: &str = "CodaPlayer/0.1";

pub async fn has_bin(name: &str) -> bool {
    // An Android app has no such programs, and starting one just to look can hang it
    if cfg!(target_os = "android") {
        return false;
    }
    tokio::process::Command::new("which")
        .arg(name)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .await
        .is_ok_and(|s| s.success())
}

/// Whether the desktop tiles windows, going by what the usual ones set for their programs.
pub fn tiles_windows() -> bool {
    [
        "HYPRLAND_INSTANCE_SIGNATURE",
        "SWAYSOCK",
        "NIRI_SOCKET",
        "I3SOCK",
    ]
    .iter()
    .any(|name| std::env::var_os(name).is_some_and(|v| !v.is_empty()))
}
