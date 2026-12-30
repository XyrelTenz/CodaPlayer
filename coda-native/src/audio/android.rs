//! The phone's player: `Playback.java` of `android/`, which Android lets play on without the app's
//! screen. This is the way there and back.

use std::collections::VecDeque;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{LazyLock, Mutex, OnceLock};

use jni::objects::{GlobalRef, JClass, JObject, JString, JValue};
use jni::sys::{jboolean, jstring};
use jni::{JNIEnv, JavaVM, NativeMethod};
use serde::Deserialize;
use serde_json::json;
use tokio::runtime::Runtime;
use tokio::sync::Notify;

use crate::models::PlayerState;

const PLAYER_CLASS: &str = "xyrel.codaplayer.Playback";

static PLAYER: OnceLock<GlobalRef> = OnceLock::new();

pub struct AndroidEngine {
    pub available: bool,
}

impl AndroidEngine {
    pub fn new() -> Self {
        Self { available: true }
    }

    pub async fn snapshot(&self) -> PlayerState {
        tell_player("state", String::new())
            .await
            .unwrap_or_default()
    }

    /// Streams play without their user agent: Android's own does as well, and starts sooner.
    pub async fn load(
        &self,
        url: &str,
        start_at: f64,
        volume: f64,
        _user_agent: Option<&str>,
    ) -> Result<PlayerState, String> {
        let song = json!({ "url": url, "startAt": start_at, "volume": volume });
        tell_player("load", song.to_string()).await
    }

    pub async fn set_paused(&self, paused: bool) -> Result<PlayerState, String> {
        tell_player("pause", paused.to_string()).await
    }

    pub async fn stop(&self) -> Result<PlayerState, String> {
        tell_player("stop", String::new()).await
    }

    pub async fn seek(&self, seconds: f64) -> Result<PlayerState, String> {
        tell_player("seek", seconds.to_string()).await
    }

    pub async fn set_volume(&self, volume: f64) -> Result<PlayerState, String> {
        tell_player("volume", volume.to_string()).await
    }

    /// There is no equalizer on phones.
    pub async fn set_eq(
        &self,
        _bands: &[f64],
        _normalize: Option<bool>,
    ) -> Result<PlayerState, String> {
        Ok(self.snapshot().await)
    }

    /// The player ends by itself, after the app is closed as well.
    pub async fn shutdown(&self) {}

    /// Tells what plays, what is up next and how it goes on, for the controls Android shows and for
    /// playing on without a screen.
    pub async fn set_session(&self, session: String) {
        let _ = tell_player("session", session).await;
    }

    /// For an app that just opened: what plays already, as JSON.
    pub async fn attach(&self) -> Option<String> {
        REMOTE.take_over();
        let session = call("attach", String::new()).await.ok()?;
        (!session.is_empty()).then_some(session)
    }

    /// What is asked for in the notification, on the lock screen or on a headset, once it is.
    /// `None` when another screen took over.
    pub async fn next_remote(&self) -> Option<String> {
        REMOTE.next().await
    }
}

/// What Android's controls ask of the app's screen.
struct Remote {
    commands: Mutex<VecDeque<String>>,
    /// Which screen listens: one that is gone must not take what is meant for the next.
    screen: AtomicU64,
    changed: Notify,
}

static REMOTE: Remote = Remote {
    commands: Mutex::new(VecDeque::new()),
    screen: AtomicU64::new(0),
    changed: Notify::const_new(),
};

impl Remote {
    fn push(&self, command: String) {
        if let Ok(mut commands) = self.commands.lock() {
            commands.push_back(command);
        }
        self.changed.notify_waiters();
    }

    fn take_over(&self) {
        if let Ok(mut commands) = self.commands.lock() {
            commands.clear();
        }
        self.screen.fetch_add(1, Ordering::SeqCst);
        self.changed.notify_waiters();
    }

    async fn next(&self) -> Option<String> {
        let screen = self.screen.load(Ordering::SeqCst);
        loop {
            // Before looking, so that nothing gets in between unnoticed
            let changed = self.changed.notified();
            if self.screen.load(Ordering::SeqCst) != screen {
                return None;
            }
            if let Some(command) = self.commands.lock().ok()?.pop_front() {
                return Some(command);
            }
            changed.await;
        }
    }
}

async fn tell_player(what: &'static str, argument: String) -> Result<PlayerState, String> {
    let state = call(what, argument).await?;
    serde_json::from_str(&state).map_err(|e| e.to_string())
}

async fn call(what: &'static str, argument: String) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        call_java(what, &argument).map_err(|e| format!("{what}: {e}"))
    })
    .await
    .map_err(|e| e.to_string())?
}

fn call_java(what: &str, argument: &str) -> jni::errors::Result<String> {
    let android = ndk_context::android_context();
    // SAFETY: both are the app's own, given by NSH, and there for as long as the process is
    let vm = unsafe { JavaVM::from_raw(android.vm().cast()) }?;
    let context = unsafe { JObject::from_raw(android.context().cast()) };
    let mut env = vm.attach_current_thread()?;

    let answer = (|| {
        let player = player_class(&mut env, &context)?;
        let what = env.new_string(what)?;
        let argument = env.new_string(argument)?;
        let answer = env
            .call_static_method(
                <&JClass>::from(player.as_obj()),
                "call",
                "(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;",
                &[
                    JValue::Object(&context),
                    JValue::Object(&what),
                    JValue::Object(&argument),
                ],
            )?
            .l()?;
        Ok(env.get_string(&JString::from(answer))?.into())
    })();
    // Left pending, it would end the app at the next call
    if env.exception_check()? {
        env.exception_describe()?;
        env.exception_clear()?;
    }
    answer
}

/// Through the app's class loader: a thread Rust started only knows Android's own classes.
fn player_class(env: &mut JNIEnv, context: &JObject) -> jni::errors::Result<GlobalRef> {
    if let Some(class) = PLAYER.get() {
        return Ok(class.clone());
    }
    let loader = env
        .call_method(context, "getClassLoader", "()Ljava/lang/ClassLoader;", &[])?
        .l()?;
    let name = env.new_string(PLAYER_CLASS)?;
    let class: JClass = env
        .call_method(
            &loader,
            "loadClass",
            "(Ljava/lang/String;)Ljava/lang/Class;",
            &[JValue::Object(&name)],
        )?
        .l()?
        .into();
    env.register_native_methods(
        &class,
        &[
            NativeMethod {
                name: "tell".into(),
                sig: "(Ljava/lang/String;)V".into(),
                fn_ptr: tell as *mut _,
            },
            NativeMethod {
                name: "resolve".into(),
                sig: "(Ljava/lang/String;Z)Ljava/lang/String;".into(),
                fn_ptr: resolve as *mut _,
            },
        ],
    )?;
    let class = env.new_global_ref(class)?;
    Ok(PLAYER.get_or_init(|| class).clone())
}

extern "system" fn tell(mut env: JNIEnv, _class: JClass, command: JString) {
    if let Ok(command) = env.get_string(&command) {
        REMOTE.push(command.into());
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Song {
    source: Option<String>,
    source_id: Option<String>,
    title: String,
    artist: String,
}

/// For songs that start without a screen: NSH's own threads may be gone with it.
static LOOKUPS: LazyLock<Option<Runtime>> = LazyLock::new(|| {
    tokio::runtime::Builder::new_multi_thread()
        .worker_threads(2)
        .enable_all()
        .build()
        .ok()
});

extern "system" fn resolve(
    mut env: JNIEnv,
    _class: JClass,
    track: JString,
    failed: jboolean,
) -> jstring {
    let found = env.get_string(&track).ok().and_then(|track| {
        let song: Song = serde_json::from_str(&String::from(track)).ok()?;
        LOOKUPS.as_ref()?.block_on(crate::find_stream(
            song.source.as_deref(),
            song.source_id.as_deref(),
            &song.title,
            &song.artist,
            failed != 0,
        ))
    });
    found
        .and_then(|stream| env.new_string(stream).ok())
        .map_or(std::ptr::null_mut(), |stream| stream.into_raw())
}
