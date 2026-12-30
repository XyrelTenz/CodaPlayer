import { AudioPlayer, Clipboard, batch, computed, signal } from "nsh";
import { fetchLyricsForTrack } from "../services/musicApi";
import {
  backendHealth,
  backendPlayerLoad,
  backendPlayerPause,
  backendPlayerSeek,
  backendPlayerShutdown,
  backendPlayerState,
  backendPlayerStop,
  backendPlayerVolume,
  backendServerOnline,
  backendSessionKnown,
  probeBackendServer,
  type BackendPlayerState,
  type RunningSession,
} from "../services/audioBackend";
import type { LyricsFetchResult } from "../services/lyrics";
import type { RepeatMode, Track } from "../types/music";
import type { SleepTimerMinutes } from "../types/settings";
import { deriveMatugenPalette, type MatugenPalette } from "../utils/matugen";
import {
  getTrack,
  patchTrack,
  queuedTracks,
  recentTracks,
  recordPlay,
  restoreSongs,
  totalListenedSeconds,
  trackMap,
  tracks,
  upsertTrack,
} from "./library";
import { settings } from "./settings";
import { preloadStream, resolveStream } from "./streams";
import { isMobile, nowPlayingOpen, showPanel, showToast } from "./ui";

export type AudioStatus =
  | "idle"
  | "resolving"
  | "buffering"
  | "playing"
  | "paused"
  | "preview-clock"
  | "error";

export const currentTrackId = signal<string>("");
/** Whether anything was played since the app opened: until then there is no player to show. */
export const playerStarted = signal(false);
export const queueIds = signal<string[]>([]);
export const isPlaying = signal(false);
export const audioStatus = signal<AudioStatus>("idle");
export const audioError = signal<string | null>(null);
export const currentTime = signal(0);
export const lyricTime = signal(0);
export const duration = signal(238);
export const volume = signal(0.82);
export const muted = signal(false);
export const shuffle = signal(false);
export const repeatMode = signal<RepeatMode>("off");
export const sleepTimerMinutes = signal<SleepTimerMinutes>(0);
export const sleepRemainingSeconds = signal(0);
/** When the sleep timer ends, in milliseconds since 1970; 0 without one. */
export const sleepAt = signal(0);

export const currentTrack = computed<Track>(() => {
  return trackMap().get(currentTrackId()) ?? tracks()[0];
});

export const activeMatugen = computed<MatugenPalette>(() => {
  return deriveMatugenPalette(currentTrack().accentColors);
});

export const playingNextTracks = computed<Track[]>(() => {
  const map = trackMap();
  const cur = currentTrackId();
  return queueIds()
    .filter((id) => id !== cur)
    .map((id) => map.get(id))
    .filter((t): t is Track => Boolean(t));
});

let simTimer: number | undefined;
let enginePollTimer: number | undefined;
let lyricTickerHandle: number | undefined;
let lyricRafHandle: number | undefined;
let sleepHandle: number | undefined;
let activeAudioPlayer: AudioPlayer | null = null;
let usingBackendEngine = false;
let playbackRunId = 0;
/** Settles once the engine has paused the last song; loading earlier could pause the new one. */
let lastSongPaused: Promise<unknown> = Promise.resolve();

let clockAnchorPos = 0;
let clockAnchorAt = 0;
let clockRunning = false;
let pollInFlight = false;
let lastUiTimePush = -1;
let seekGuardUntil = 0;
/** Tells what the engine says after the last seek from what it said before it. */
let seekCount = 0;

/** Past this gap from the engine's position the clock jumps; within it, it eases over. */
const MAX_CLOCK_JITTER_SECS = 0.14;
/** Shown for the moment until the stream says how long the song is. */
const UNKNOWN_LENGTH_SECS = 210;
/** How often the clock moves while no lyrics are on screen. */
const IDLE_TICK_MS = 140;
/** How long after a seek the engine may still report where it was before. */
const SEEK_GUARD_MS = 450;

function setClockAnchor(pos: number, running: boolean, snap = true) {
  const now = Date.now();
  const safePos = Math.max(0, pos);
  let jump = true;
  if (snap || !clockRunning) {
    clockAnchorPos = safePos;
  } else {
    const predicted = clockAnchorPos + (now - clockAnchorAt) / 1000;
    const drift = safePos - predicted;
    // Snap cleanly on seeks/stalls; gently phase-lock tiny jitter
    jump = Math.abs(drift) > MAX_CLOCK_JITTER_SECS;
    clockAnchorPos = jump ? safePos : predicted + drift * 0.35;
  }
  clockAnchorAt = now;
  clockRunning = running;
  if (jump) lyricTime.set(clockAnchorPos);
  if (snap || Math.abs(clockAnchorPos - lastUiTimePush) >= 0.12) {
    lastUiTimePush = clockAnchorPos;
    currentTime.set(clockAnchorPos);
  }
}

/** Where playback is now, carried forward from the last position the engine reported. */
function clockPosition(): number {
  const elapsed = clockRunning ? (Date.now() - clockAnchorAt) / 1000 : 0;
  return Math.min(duration(), Math.max(0, clockAnchorPos + elapsed));
}

function stopLyricClock() {
  clockRunning = false;
  if (lyricRafHandle !== undefined && typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(lyricRafHandle);
    lyricRafHandle = undefined;
  }
  if (lyricTickerHandle !== undefined) {
    // Either a timeout or an interval: both clear the same
    clearTimeout(lyricTickerHandle);
    clearInterval(lyricTickerHandle);
    lyricTickerHandle = undefined;
  }
}

function tickLyricClock() {
  if (!clockRunning || !isPlaying()) return;
  const est = clockPosition();
  // Corrections of a few ms must not flick a lit line or word back
  const prev = lyricTime();
  if (est >= prev || prev - est > MAX_CLOCK_JITTER_SECS) lyricTime.set(est);
  if (Math.abs(est - lastUiTimePush) >= 0.14) {
    lastUiTimePush = est;
    currentTime.set(est);
  }
}

function startLyricClock() {
  stopLyricClock();
  clockRunning = true;
  if (typeof requestAnimationFrame === "function") {
    const step = () => {
      if (!clockRunning || !isPlaying()) {
        lyricRafHandle = undefined;
        return;
      }
      tickLyricClock();
      schedule();
    };
    // Only lyrics need every frame: behind a closed player, waking for each one costs CPU
    // and leaves less of it to the animations on screen
    const schedule = () => {
      if (nowPlayingOpen()) {
        lyricTickerHandle = undefined;
        lyricRafHandle = requestAnimationFrame(step);
      } else {
        lyricRafHandle = undefined;
        lyricTickerHandle = setTimeout(step, IDLE_TICK_MS);
      }
    };
    schedule();
    return;
  }
  lyricTickerHandle = setInterval(tickLyricClock, 33);
}

function stopEnginePoll() {
  pollInFlight = false;
  if (enginePollTimer !== undefined) {
    clearInterval(enginePollTimer);
    enginePollTimer = undefined;
  }
}

/** Takes over where the engine is and whether it sounds. False for word from before a seek. */
function followEngine(st: BackendPlayerState, askedAt: number): boolean {
  if (Date.now() < seekGuardUntil && Math.abs(st.currentTime - clockPosition()) > 0.75) return false;

  const rttSec = Math.min(0.16, Math.max(0, (Date.now() - askedAt) / 1000));
  const livePlaying = !st.paused && !st.buffering && st.currentTime > 0;
  if (livePlaying) {
    if (audioStatus() !== "playing") audioStatus.set("playing");
    setClockAnchor(st.currentTime + rttSec * 0.5, true, false);
    if (lyricRafHandle === undefined && lyricTickerHandle === undefined) startLyricClock();
  } else {
    if (st.buffering && audioStatus() !== "buffering") audioStatus.set("buffering");
    setClockAnchor(st.currentTime, false, true);
    stopLyricClock();
  }
  return true;
}

function startEnginePoll(trackId: string, runId: number, onFail: (reason: string) => void) {
  stopEnginePoll();
  const pollOnce = async () => {
    if (runId !== playbackRunId || currentTrackId() !== trackId || !usingBackendEngine) {
      stopEnginePoll();
      return;
    }
    if (pollInFlight) return;
    pollInFlight = true;
    const askedAt = Date.now();
    const seeks = seekCount;
    const st = await backendPlayerState();
    pollInFlight = false;
    if (!st || runId !== playbackRunId || currentTrackId() !== trackId) return;

    if (Number.isFinite(st.duration) && st.duration > 0) {
      if (Math.abs(st.duration - duration()) >= 0.5) {
        duration.set(st.duration);
        patchTrack(trackId, { duration: st.duration });
      }
    }
    if (st.error) {
      stopEnginePoll();
      onFail(st.error);
      return;
    }
    if (st.ended) {
      stopEnginePoll();
      stopLyricClock();
      handleTrackEnd();
      return;
    }
    if (seeks !== seekCount) return;
    if (followEngine(st, askedAt) && !st.paused && !st.buffering) {
      totalListenedSeconds.update((s) => s + 0.16);
    }
  };
  pollOnce();
  enginePollTimer = setInterval(pollOnce, 160);
}

/**
 * Seeks the engine. The clock waits at the new place until there is sound from it: running on
 * meanwhile, the lyrics would get ahead and jump back.
 */
async function seekEngine(seconds: number) {
  const seek = ++seekCount;
  setClockAnchor(seconds, false, true);
  stopLyricClock();
  let askedAt = Date.now();
  let st = await backendPlayerSeek(seconds);
  // Its answer can be from just before it moved
  while (st && seek === seekCount && usingBackendEngine && !followEngine(st, askedAt)) {
    await new Promise((resolve) => setTimeout(resolve, 30));
    if (seek !== seekCount || !usingBackendEngine) return;
    askedAt = Date.now();
    st = await backendPlayerState();
  }
}

function stopSimTimer() {
  if (simTimer !== undefined) {
    clearInterval(simTimer);
    simTimer = undefined;
  }
}

function disposePlayer() {
  stopEnginePoll();
  stopLyricClock();
  if (usingBackendEngine) {
    usingBackendEngine = false;
    lastSongPaused = backendPlayerPause(true).catch(() => {});
  }
  if (activeAudioPlayer) {
    try {
      activeAudioPlayer.pause();
      activeAudioPlayer.dispose();
    } catch {}
    activeAudioPlayer = null;
  }
}

function startSimClock() {
  stopSimTimer();
  audioStatus.set("preview-clock");
  setClockAnchor(currentTime(), true, true);
  startLyricClock();
  let last = clockPosition();
  simTimer = setInterval(() => {
    if (!isPlaying()) {
      stopSimTimer();
      return;
    }
    const now = clockPosition();
    const listened = Math.max(0, now - last);
    last = now;
    totalListenedSeconds.update((s) => s + listened);
    if (now >= duration()) handleTrackEnd();
  }, 250);
}

/** Stops at a song that cannot be played, and says so. */
function giveUp(track: Track, reason: string) {
  stopSimTimer();
  disposePlayer();
  batch(() => {
    isPlaying.set(false);
    audioStatus.set("error");
    audioError.set(reason);
  });
  showToast(`Couldn't play “${track.title}” right now. Try again in a bit.`);
}

/** What to do once a song stops playing by itself. `again`: this was its second try. */
const songFailed = (track: Track, again: boolean) => (reason: string) => {
  // Paused, it is looked up again once it plays on
  if (!isPlaying()) disposePlayer();
  else if (again || track.isLocal) giveUp(track, reason);
  else startTrackAudio(track, true).catch(() => giveUp(track, reason));
};

/** `onFail` is called once, and not after another song took over. */
function attachAudioPlayer(
  trackId: string,
  url: string,
  startAt: number,
  onFail: (reason: string) => void,
) {
  stopSimTimer();
  disposePlayer();
  let failed = false;
  // Not by the run: pausing ends that, and the player plays on after it
  const isCurrent = () => !failed && activeAudioPlayer === player && currentTrackId() === trackId;
  const fail = (reason: string) => {
    if (!isCurrent()) return;
    failed = true;
    onFail(reason);
  };
  let player: AudioPlayer | null = null;
  try {
    player = new AudioPlayer(url, { volume: muted() ? 0 : volume() });
    activeAudioPlayer = player;
    audioStatus.set("buffering");
    audioError.set(null);

    player.on("load", (info) => {
      if (!isCurrent()) return;
      if (Number.isFinite(info.duration) && info.duration > 0) {
        duration.set(info.duration);
        patchTrack(trackId, { duration: info.duration });
      }
    });
    player.on("buffer", (buf) => {
      if (!isCurrent()) return;
      if (buf.buffering) {
        audioStatus.set("buffering");
        stopLyricClock();
      } else if (isPlaying()) {
        audioStatus.set("playing");
        startLyricClock();
      }
    });
    player.on("progress", (prog) => {
      if (!isCurrent()) return;
      setClockAnchor(prog.currentTime, isPlaying(), false);
      if (Number.isFinite(prog.duration) && prog.duration > 0) {
        duration.set(prog.duration);
      }
      if (isPlaying() && audioStatus() !== "playing") {
        audioStatus.set("playing");
      }
      if (isPlaying() && lyricRafHandle === undefined && lyricTickerHandle === undefined) {
        startLyricClock();
      }
    });
    player.on("end", () => {
      if (!isCurrent()) return;
      handleTrackEnd();
    });
    player.on("error", (err) => fail(err.message || err.code || "Stream failed"));

    if (startAt > 0) player.seek(startAt);
    player
      .play()
      .then(() => {
        if (!isCurrent()) return;
        if (isPlaying()) audioStatus.set("playing");
        preloadStream(getTrack(nextTrackId() ?? ""));
      })
      .catch((err) => fail(err instanceof Error ? err.message : "Playback blocked"));
  } catch (err) {
    fail(err instanceof Error ? err.message : "AudioPlayer unavailable");
  }
}

const lyricsRuns = new Map<string, number>();

async function hydrateLyricsInBackground(track: Track, refetch = false) {
  if (!settings().moduleLyrics || (track.lyricsLoaded && !refetch)) return;
  const run = (lyricsRuns.get(track.id) ?? 0) + 1;
  lyricsRuns.set(track.id, run);
  patchTrack(track.id, { lyricsLoaded: true });

  const apply = (hit: LyricsFetchResult) => {
    if (lyricsRuns.get(track.id) !== run) return;
    // Don't overwrite synced lyrics with plain unsynced text
    const current = getTrack(track.id);
    const hasSynced = current?.lyrics?.some((l) => l.time >= 0) ?? false;
    if (hit.sync === "plain" && hasSynced) return;
    if (current?.lyrics === hit.lines) return;
    patchTrack(track.id, {
      lyrics: hit.lines,
      lyricsLoaded: true,
      lyricsSync: hit.sync,
      lyricsSource: hit.source,
    });
  };

  const hit = await fetchLyricsForTrack(track, apply);
  if (hit && hit.lines.length > 0) apply(hit);
  // Nothing found may only mean offline: look again the next time it plays
  else if (lyricsRuns.get(track.id) === run) patchTrack(track.id, { lyricsLoaded: false });
}

/**
 * Finds and plays a song from `currentTime`, which a seek may still move while it connects.
 * `again`: the stream found last did not play, so another gets one try.
 */
async function startTrackAudio(track: Track, again = false) {
  const runId = ++playbackRunId;
  stopSimTimer();
  disposePlayer();
  audioError.set(null);

  if (!backendServerOnline()) {
    await probeBackendServer();
    if (runId !== playbackRunId || currentTrackId() !== track.id || !isPlaying()) {
      return;
    }
  }

  hydrateLyricsInBackground(track).catch(() => {});

  const onFail = songFailed(track, again);
  const tryLoadUrl = async (url: string, userAgent?: string) => {
    if (backendServerOnline() && backendHealth()?.audio) {
      audioStatus.set("buffering");
      await Promise.all([lastSongPaused, backendSessionKnown()]);
      if (runId !== playbackRunId || currentTrackId() !== track.id) return true;
      const startAt = currentTime();
      const loaded = await backendPlayerLoad(url, startAt, muted() ? 0 : volume(), userAgent);
      if (runId !== playbackRunId || currentTrackId() !== track.id) return true;
      if (loaded?.active) {
        usingBackendEngine = true;
        if (currentTime() !== startAt) seekTo(currentTime());
        startEnginePoll(track.id, runId, onFail);
        preloadStream(getTrack(nextTrackId() ?? ""));
        return true;
      }
    }
    attachAudioPlayer(track.id, url, currentTime(), onFail);
    return true;
  };

  // Files keep their address; streams expire, so ask for a fresh one
  if (track.audioUrl && track.isLocal) {
    await tryLoadUrl(track.audioUrl, track.userAgent);
    return;
  }

  audioStatus.set("resolving");
  const resolved = await resolveStream(track, again);
  if (runId !== playbackRunId || currentTrackId() !== track.id || !isPlaying()) {
    return;
  }

  if (resolved?.audioUrl) {
    if (
      typeof resolved.duration === "number" &&
      Number.isFinite(resolved.duration) &&
      resolved.duration > 0
    ) {
      duration.set(resolved.duration);
    }
    patchTrack(track.id, {
      audioUrl: resolved.audioUrl,
      userAgent: resolved.userAgent ?? track.userAgent,
      artworkUrl: resolved.artworkUrl ?? track.artworkUrl,
      sourceLabel: resolved.sourceLabel ?? track.sourceLabel,
      duration: resolved.duration ?? track.duration,
      streamResolved: true,
    });
    // Lyrics were looked up by the catalog's length: match them to the recording that plays
    const playing = getTrack(track.id);
    if (playing && Math.abs(playing.duration - track.duration) > 2) {
      hydrateLyricsInBackground(playing, true).catch(() => {});
    }
    await tryLoadUrl(resolved.directUrl ?? resolved.audioUrl, resolved.userAgent);
    return;
  }

  if (backendServerOnline()) {
    giveUp(track, "Song not found");
    return;
  }
  // Without the native side there is nothing to find songs with: only the clock runs
  startSimClock();
}

export function playTrack(trackId: string, openQueue = false) {
  const track = getTrack(trackId);
  if (!track) return;
  if (!tracks().includes(track)) upsertTrack(track);
  batch(() => {
    currentTrackId.set(track.id);
    playerStarted.set(true);
    setClockAnchor(0, false, true);
    duration.set(track.duration || UNKNOWN_LENGTH_SECS);
    isPlaying.set(true);
    audioStatus.set(track.streamResolved && track.audioUrl ? "buffering" : "resolving");
    audioError.set(null);
    if (!queueIds().includes(track.id)) {
      // Something has to follow it: the other songs there are
      const next = queueIds().length > 0 ? queueIds() : tracks().filter((t) => !t.isLocal).map((t) => t.id);
      queueIds.set([track.id, ...next.filter((id) => id !== track.id)]);
    }
    if (openQueue) {
      nowPlayingOpen.set(true);
      showPanel("queue");
    }
  });
  recordPlay(track.id);
  startTrackAudio(track).catch(() => startSimClock());
}

export function playStreamTrack(track: Track, openQueue = false) {
  upsertTrack(track);
  playTrack(track.id, openQueue);
}

/** Plays the songs of a page: in order, shuffled, or as the player is set from one of them. */
export function playAll(list: Track[], start: number | "inOrder" | "shuffled") {
  if (list.length === 0) return;
  const first =
    start === "shuffled" ? Math.floor(Math.random() * list.length) : start === "inOrder" ? 0 : start;
  batch(() => {
    queuedTracks.set(list);
    queueIds.set(list.map((t) => t.id));
    if (typeof start !== "number") shuffle.set(start === "shuffled");
  });
  playTrack(list[first].id);
}

export function togglePlayPause() {
  if (!currentTrackId()) {
    playTrack((recentTracks()[0] ?? tracks()[0]).id);
    return;
  }
  const track = currentTrack();
  if (isPlaying()) {
    ++playbackRunId;
    isPlaying.set(false);
    audioStatus.set("paused");
    stopSimTimer();
    stopEnginePoll();
    stopLyricClock();
    if (usingBackendEngine) {
      backendPlayerPause(true).catch(() => {});
    }
    if (activeAudioPlayer) {
      try {
        activeAudioPlayer.pause();
      } catch {}
    }
    return;
  }
  playerStarted.set(true);
  isPlaying.set(true);
  if (currentTime() >= duration() - 0.5) currentTime.set(0);
  if (usingBackendEngine) {
    audioStatus.set("playing");
    backendPlayerPause(false).catch(() => {});
    startEnginePoll(track.id, ++playbackRunId, songFailed(track, false));
    return;
  }
  if (activeAudioPlayer && track.audioUrl) {
    try {
      audioStatus.set("playing");
      // What goes wrong comes as its `error`
      activeAudioPlayer.play().catch(() => {});
    } catch {
      startTrackAudio(track).catch(() => giveUp(track, "Playback failed"));
    }
  } else {
    startTrackAudio(track).catch(() => startSimClock());
  }
}

/** Takes over what the phone kept playing while the app was closed. */
export function adoptSession(session: RunningSession) {
  const { queue, state } = session;
  const track = queue[session.index];
  if (!track) return;
  batch(() => {
    restoreSongs(queue);
    for (const id of session.started) recordPlay(id);
    queueIds.set(queue.map((t) => t.id));
    currentTrackId.set(track.id);
    shuffle.set(session.shuffle);
    repeatMode.set(session.repeat);
    playerStarted.set(true);
    duration.set(state.duration || track.duration || UNKNOWN_LENGTH_SECS);
    isPlaying.set(!state.paused);
    audioStatus.set(state.paused ? "paused" : "buffering");
    setClockAnchor(state.currentTime, false, true);
  });
  usingBackendEngine = true;
  if (session.sleepAt > Date.now()) startSleepTimer(session.sleepAt);
  if (!state.paused) startEnginePoll(track.id, ++playbackRunId, songFailed(track, false));
  hydrateLyricsInBackground(track).catch(() => {});
}

/** Puts the player away: the music stops, and nothing is up next. */
export function dismissPlayer() {
  ++playbackRunId;
  batch(() => {
    isPlaying.set(false);
    audioStatus.set("paused");
    playerStarted.set(false);
    queueIds.set([currentTrackId()]);
  });
  stopSimTimer();
  disposePlayer();
}

export function seekTo(seconds: number) {
  const clamped = Math.max(0, Math.min(duration(), seconds));
  seekGuardUntil = Date.now() + SEEK_GUARD_MS;
  if (usingBackendEngine) seekEngine(clamped).catch(() => {});
  else setClockAnchor(clamped, clockRunning, true);
  if (activeAudioPlayer) {
    try {
      activeAudioPlayer.seek(clamped);
    } catch {}
  }
}

/** What the arrow keys moved the song by in one go, in seconds; 0 once they rest. */
export const nudged = signal(0);
const NUDGE_SECS = 5;
/** Presses closer together than this add up. */
const NUDGE_REST_MS = 900;
/** A held key moves on this often. */
const NUDGE_REPEAT_MS = 140;
/** Going forward stops short of the end, so as not to skip the song. */
const NUDGE_END_SECS = 1;
let nudgeTimer: number | undefined;
let nudgedAt = 0;

export function nudge(direction: 1 | -1) {
  const now = Date.now();
  if (!playerStarted() || now - nudgedAt < NUDGE_REPEAT_MS) return;
  const from = clockPosition();
  const to =
    direction > 0
      ? Math.max(from, Math.min(duration() - NUDGE_END_SECS, from + NUDGE_SECS))
      : Math.max(0, from - NUDGE_SECS);
  nudgedAt = now;
  clearTimeout(nudgeTimer);
  nudgeTimer = setTimeout(() => nudged.set(0), NUDGE_REST_MS);
  if (Math.abs(to - from) < 0.5) return;
  const goesOn = Math.sign(nudged()) === direction;
  nudged.set((goesOn ? nudged() : 0) + direction * NUDGE_SECS);
  seekTo(to);
}

export function setVolume(next: number) {
  const clamped = Math.max(0, Math.min(1, next));
  volume.set(clamped);
  if (clamped > 0 && muted()) muted.set(false);
  if (usingBackendEngine) {
    backendPlayerVolume(muted() ? 0 : clamped).catch(() => {});
  }
  if (activeAudioPlayer) {
    try {
      activeAudioPlayer.volume = muted() ? 0 : clamped;
    } catch {}
  }
}

export function toggleMute() {
  muted.update((m) => !m);
  if (usingBackendEngine) {
    backendPlayerVolume(muted() ? 0 : volume()).catch(() => {});
  }
  if (activeAudioPlayer) {
    try {
      activeAudioPlayer.volume = muted() ? 0 : volume();
    } catch {}
  }
}

export function toggleShuffle() {
  shuffle.update((s) => !s);
}

export function cycleRepeatMode() {
  repeatMode.update((m) => (m === "off" ? "all" : m === "all" ? "one" : "off"));
}

let shufflePick: string | undefined;

/** What plays after the current song, decided ahead so that it can be looked up in time. */
function nextTrackId(): string | undefined {
  const list = queueIds();
  const current = currentTrackId();
  if (!shuffle() || list.length < 2) return list[(list.indexOf(current) + 1) % list.length];
  if (!shufflePick || shufflePick === current || !list.includes(shufflePick)) {
    const others = list.filter((id) => id !== current);
    shufflePick = others[Math.floor(Math.random() * others.length)];
  }
  return shufflePick;
}

export function handleTrackEnd() {
  if (repeatMode() === "one") {
    seekTo(0);
    if (isPlaying()) startTrackAudio(currentTrack());
    return;
  }
  const list = queueIds();
  if (list.length === 0) {
    isPlaying.set(false);
    stopSimTimer();
    return;
  }
  const idx = list.indexOf(currentTrackId());
  const hasNext = (shuffle() && list.length > 1) || (idx >= 0 && idx + 1 < list.length);
  const next = nextTrackId();
  if (next && (hasNext || repeatMode() === "all" || settings().autoplay)) playTrack(next);
  else {
    isPlaying.set(false);
    stopSimTimer();
    currentTime.set(0);
  }
}

export function skipNext() {
  const next = nextTrackId();
  if (next) playTrack(next);
}

export function skipPrev() {
  if (currentTime() > 3) {
    seekTo(0);
    return;
  }
  const list = queueIds();
  if (list.length === 0) return;
  const idx = list.indexOf(currentTrackId());
  playTrack(idx > 0 ? list[idx - 1] : list[list.length - 1]);
}

export function playNextInQueue(trackId: string) {
  queueIds.update((ids) => {
    const without = ids.filter((id) => id !== trackId);
    const curIdx = without.indexOf(currentTrackId());
    if (curIdx === -1) return [trackId, ...without];
    return [...without.slice(0, curIdx + 1), trackId, ...without.slice(curIdx + 1)];
  });
  showToast("Playing next");
}

export function addToQueue(trackId: string) {
  queueIds.update((ids) => (ids.includes(trackId) ? ids : [...ids, trackId]));
  showToast("Added to queue");
}

function stopSleepTimer() {
  clearInterval(sleepHandle);
  sleepHandle = undefined;
  batch(() => {
    sleepAt.set(0);
    sleepRemainingSeconds.set(0);
    sleepTimerMinutes.set(0);
  });
}

function startSleepTimer(endsAt: number) {
  clearInterval(sleepHandle);
  const remaining = () => Math.max(0, Math.round((endsAt - Date.now()) / 1000));
  sleepAt.set(endsAt);
  sleepRemainingSeconds.set(remaining());
  sleepHandle = setInterval(() => {
    sleepRemainingSeconds.set(remaining());
    if (remaining() > 0) return;
    stopSleepTimer();
    if (isPlaying()) togglePlayPause();
    showToast("Sleep timer paused playback");
  }, 1000);
}

export function cycleSleepTimer() {
  const order: SleepTimerMinutes[] = [0, 15, 30, 60];
  const next = order[(order.indexOf(sleepTimerMinutes()) + 1) % order.length];
  if (next === 0) {
    stopSleepTimer();
    showToast("Sleep timer off");
    return;
  }
  sleepTimerMinutes.set(next);
  startSleepTimer(Date.now() + next * 60_000);
  showToast(`Sleep timer set for ${next}m`);
}

export async function shareTrack(track: Track) {
  const url = `https://codaplayer.app/track/${track.id}?t=${encodeURIComponent(track.title)}`;
  try {
    await Clipboard.writeText(url);
    showToast("Share link copied to clipboard");
  } catch {
    showToast("Copied link");
  }
}

export function stopBackendPlayback() {
  usingBackendEngine = false;
  backendPlayerStop().catch(() => {});
  backendPlayerShutdown().catch(() => {});
}

export function cleanupPlaybackTimers() {
  clearTimeout(nudgeTimer);
  stopSimTimer();
  stopEnginePoll();
  stopLyricClock();
  // A phone plays on without the app
  if (!isMobile()) stopBackendPlayback();
  if (activeAudioPlayer) {
    try {
      activeAudioPlayer.pause();
      activeAudioPlayer.dispose();
    } catch {}
    activeAudioPlayer = null;
  }
  if (sleepHandle !== undefined) {
    clearInterval(sleepHandle);
    sleepHandle = undefined;
  }
}
