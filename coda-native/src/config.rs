use std::process::Stdio;

pub const USER_AGENT: &str = "CodaPlayer/0.1";

pub async fn has_bin(name: &str) -> bool {
    tokio::process::Command::new("which")
        .arg(name)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .await
        .is_ok_and(|s| s.success())
}
