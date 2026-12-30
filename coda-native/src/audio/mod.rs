#[cfg(target_os = "android")]
mod android;
#[cfg(not(target_os = "android"))]
pub mod mpv;

#[cfg(target_os = "android")]
pub use android::AndroidEngine as Engine;
#[cfg(not(target_os = "android"))]
pub use mpv::MpvEngine as Engine;
