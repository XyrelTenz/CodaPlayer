import { AudioPlayer, Clipboard, batch, computed, signal } from "nsh";
import { QUEUE_DEFAULT_IDS } from "../data/catalog";
import type { RepeatMode, Track } from "../types/music";
import type { SleepTimerMinutes } from "../types/settings";
import { getTrack, recordPlay, totalListenedSeconds, trackMap, tracks } from "./library";
import { settings } from "./settings";
import { nowPlayingOpen, nowPlayingPanel, showToast } from "./ui";

export const currentTrackId = signal<string>("far-away");
export const queueIds = signal<string[]>(QUEUE_DEFAULT_IDS);
export const isPlaying = signal(false);
export const currentTime = signal(0);
export const duration = signal(238);
export const volume = signal(0.82);
export const muted = signal(false);
export const shuffle = signal(false);
export const repeatMode = signal<RepeatMode>("off");
export const sleepTimerMinutes = signal<SleepTimerMinutes>(0);
export const sleepRemainingSeconds = signal(0);

export const currentTrack = computed<Track>(() => {
  return trackMap().get(currentTrackId()) ?? tracks()[0];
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
let sleepHandle: number | undefined;
let activeAudioPlayer: AudioPlayer | null = null;

function stopSimTimer() {
  if (simTimer !== undefined) {
    clearInterval(simTimer);
    simTimer = undefined;
  }
}

function disposePlayer() {
  if (activeAudioPlayer) {
    try {
      activeAudioPlayer.pause();
      activeAudioPlayer.dispose();
    } catch {
      // ignore
    }
    activeAudioPlayer = null;
  }
}

function startSimClock() {
  stopSimTimer();
  simTimer = setInterval(() => {
    if (!isPlaying()) {
      stopSimTimer();
      return;
    }
    const next = currentTime() + 0.25;
    totalListenedSeconds.update((s) => s + 0.25);
    if (next >= duration()) handleTrackEnd();
    else currentTime.set(next);
  }, 250);
}

function startTrackAudio(track: Track, startAt = 0) {
  stopSimTimer();
  disposePlayer();
  if (track.audioUrl) {
    try {
      const player = new AudioPlayer(track.audioUrl, { volume: muted() ? 0 : volume() });
      activeAudioPlayer = player;
      player.on("load", (info) => {
        if (Number.isFinite(info.duration) && info.duration > 0) duration.set(info.duration);
      });
      player.on("progress", (prog) => {
        currentTime.set(prog.currentTime);
        if (Number.isFinite(prog.duration) && prog.duration > 0) duration.set(prog.duration);
      });
      player.on("end", () => handleTrackEnd());
      player.on("error", () => {
        showToast("Audio stream unavailable — using preview clock");
        startSimClock();
      });
      if (startAt > 0) player.seek(startAt);
      player.play().catch(() => startSimClock());
      return;
    } catch {
      // fallback
    }
  }
  startSimClock();
}

export function playTrack(trackId: string, openQueue = false) {
  const track = getTrack(trackId);
  if (!track) return;
  batch(() => {
    currentTrackId.set(track.id);
    currentTime.set(0);
    duration.set(track.duration);
    isPlaying.set(true);
    if (!queueIds().includes(track.id)) queueIds.update((q) => [track.id, ...q]);
    if (openQueue) {
      nowPlayingOpen.set(true);
      nowPlayingPanel.set("queue");
    }
  });
  recordPlay(track.id);
  startTrackAudio(track, 0);
}

export function togglePlayPause() {
  const track = currentTrack();
  if (isPlaying()) {
    isPlaying.set(false);
    stopSimTimer();
    if (activeAudioPlayer) {
      try {
        activeAudioPlayer.pause();
      } catch {
        // ignore
      }
    }
    return;
  }
  isPlaying.set(true);
  if (currentTime() >= duration() - 0.5) currentTime.set(0);
  if (activeAudioPlayer && track.audioUrl) {
    try {
      activeAudioPlayer.play().catch(() => startSimClock());
    } catch {
      startSimClock();
    }
  } else {
    startTrackAudio(track, currentTime());
  }
}

export function seekTo(seconds: number) {
  const clamped = Math.max(0, Math.min(duration(), seconds));
  currentTime.set(clamped);
  if (activeAudioPlayer) {
    try {
      activeAudioPlayer.seek(clamped);
    } catch {
      // ignore
    }
  }
}

export function setVolume(next: number) {
  const clamped = Math.max(0, Math.min(1, next));
  volume.set(clamped);
  if (clamped > 0 && muted()) muted.set(false);
  if (activeAudioPlayer) {
    try {
      activeAudioPlayer.volume = muted() ? 0 : clamped;
    } catch {
      // ignore
    }
  }
}

export function toggleMute() {
  muted.update((m) => !m);
  if (activeAudioPlayer) {
    try {
      activeAudioPlayer.volume = muted() ? 0 : volume();
    } catch {
      // ignore
    }
  }
}

export function toggleShuffle() {
  shuffle.update((s) => !s);
}

export function cycleRepeatMode() {
  repeatMode.update((m) => (m === "off" ? "all" : m === "all" ? "one" : "off"));
}

export function handleTrackEnd() {
  if (repeatMode() === "one") {
    seekTo(0);
    if (isPlaying()) startTrackAudio(currentTrack(), 0);
    return;
  }
  const list = queueIds();
  if (list.length === 0) {
    isPlaying.set(false);
    stopSimTimer();
    return;
  }
  if (shuffle() && list.length > 1) {
    const others = list.filter((id) => id !== currentTrackId());
    playTrack(others[Math.floor(Math.random() * others.length)]);
    return;
  }
  const idx = list.indexOf(currentTrackId());
  if (idx >= 0 && idx + 1 < list.length) playTrack(list[idx + 1]);
  else if (repeatMode() === "all" || settings().autoplay) playTrack(list[0]);
  else {
    isPlaying.set(false);
    stopSimTimer();
    currentTime.set(0);
  }
}

export function skipNext() {
  const list = queueIds();
  if (list.length === 0) return;
  if (shuffle() && list.length > 1) {
    const others = list.filter((id) => id !== currentTrackId());
    playTrack(others[Math.floor(Math.random() * others.length)]);
    return;
  }
  const idx = list.indexOf(currentTrackId());
  playTrack(idx >= 0 ? list[(idx + 1) % list.length] : list[0]);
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

export function cycleSleepTimer() {
  const order: SleepTimerMinutes[] = [0, 15, 30, 60];
  const next = order[(order.indexOf(sleepTimerMinutes()) + 1) % order.length];
  sleepTimerMinutes.set(next);
  if (sleepHandle !== undefined) {
    clearInterval(sleepHandle);
    sleepHandle = undefined;
  }
  if (next === 0) {
    sleepRemainingSeconds.set(0);
    showToast("Sleep timer off");
    return;
  }
  sleepRemainingSeconds.set(next * 60);
  showToast(`Sleep timer set for ${next}m`);
  sleepHandle = setInterval(() => {
    const rem = sleepRemainingSeconds() - 1;
    if (rem <= 0) {
      sleepRemainingSeconds.set(0);
      sleepTimerMinutes.set(0);
      if (sleepHandle !== undefined) {
        clearInterval(sleepHandle);
        sleepHandle = undefined;
      }
      if (isPlaying()) togglePlayPause();
      showToast("Sleep timer paused playback");
    } else {
      sleepRemainingSeconds.set(rem);
    }
  }, 1000);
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

export function cleanupPlaybackTimers() {
  stopSimTimer();
  disposePlayer();
  if (sleepHandle !== undefined) {
    clearInterval(sleepHandle);
    sleepHandle = undefined;
  }
}
