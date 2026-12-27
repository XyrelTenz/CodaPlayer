import { signal } from "nsh";
import type { LyricLine, LyricsSource, LyricsSync, Track } from "../types/music";

export const BACKEND_API_BASE = "http://127.0.0.1:41920";

export interface BackendHealth {
  ok: boolean;
  engine: "native" | "proxy";
  audio: boolean;
  ffmpeg: boolean;
  ffprobe: boolean;
  ytDlp: boolean;
  streaming: boolean;
}

export interface BackendPlayerState {
  active: boolean;
  paused: boolean;
  currentTime: number;
  duration: number;
  buffering: boolean;
  ended: boolean;
  volume: number;
  eqBands: number[];
  normalize: boolean;
  error: string | null;
}

export const backendHealth = signal<BackendHealth | null>(null);
export const backendServerOnline = signal(false);

let probePromise: Promise<boolean> | null = null;
let lastFailedProbeAt = 0;

async function reqJson<T>(
  path: string,
  init?: RequestInit,
  timeoutMs = 1500,
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${BACKEND_API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function probeBackendServer(force = false): Promise<boolean> {
  if (backendServerOnline() && !force) return Promise.resolve(true);
  if (probePromise && !force) return probePromise;
  if (!force && lastFailedProbeAt > 0 && Date.now() - lastFailedProbeAt < 4000) {
    return Promise.resolve(false);
  }
  probePromise = (async () => {
    const info = await reqJson<BackendHealth>("/api/health", undefined, 500);
    probePromise = null;
    if (info?.ok) {
      lastFailedProbeAt = 0;
      backendHealth.set(info);
      backendServerOnline.set(true);
      return true;
    }
    lastFailedProbeAt = Date.now();
    backendHealth.set(null);
    backendServerOnline.set(false);
    return false;
  })();
  return probePromise;
}

export function resetBackendProbe() {
  probePromise = null;
}

export async function backendTrending(limit = 14): Promise<Track[] | null> {
  if (!backendServerOnline()) return null;
  return reqJson<Track[]>(`/api/trending?limit=${limit}`, undefined, 6000);
}

export async function backendSearch(query: string, limit = 14): Promise<Track[] | null> {
  if (!backendServerOnline()) return null;
  return reqJson<Track[]>(
    `/api/search?q=${encodeURIComponent(query)}&limit=${limit}`,
    undefined,
    7000,
  );
}

export async function backendResolve(track: Track): Promise<{
  audioUrl: string;
  directUrl: string;
  userAgent?: string | null;
  artworkUrl?: string;
  isPreview: boolean;
  sourceLabel: string;
  duration?: number;
} | null> {
  if (!backendServerOnline()) return null;
  const qs = new URLSearchParams({
    title: track.title,
    artist: track.artist,
  });
  if (track.source) qs.set("source", track.source);
  if (track.sourceId) qs.set("sourceId", track.sourceId);
  return reqJson(`/api/resolve?${qs.toString()}`, undefined, 10000);
}

export async function backendLyrics(track: Track): Promise<{
  lines: LyricLine[];
  sync: LyricsSync;
  source: LyricsSource;
} | null> {
  if (!backendServerOnline()) return null;
  const qs = new URLSearchParams({
    title: track.title,
    artist: track.artist,
    duration: String(Math.round(track.duration)),
  });
  if (track.source === "youtube" && track.sourceId) {
    qs.set("videoId", track.sourceId);
  }
  return reqJson(`/api/lyrics?${qs.toString()}`, undefined, 9000);
}

export function backendPlayerLoad(
  url: string,
  startAt = 0,
  volume = 0.82,
  userAgent?: string,
): Promise<BackendPlayerState | null> {
  return reqJson<BackendPlayerState>(
    "/api/player/load",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        userAgent ? { url, startAt, volume, userAgent } : { url, startAt, volume },
      ),
    },
    8000,
  );
}

export function backendPlayerPause(paused: boolean): Promise<BackendPlayerState | null> {
  return reqJson<BackendPlayerState>("/api/player/pause", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ paused }),
  });
}

export function backendPlayerStop(): Promise<BackendPlayerState | null> {
  return reqJson<BackendPlayerState>("/api/player/stop", { method: "POST" }, 500);
}

export function backendPlayerSeek(seconds: number): Promise<BackendPlayerState | null> {
  return reqJson<BackendPlayerState>("/api/player/seek", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ seconds }),
  });
}

export function backendPlayerVolume(volume: number): Promise<BackendPlayerState | null> {
  return reqJson<BackendPlayerState>("/api/player/volume", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ volume }),
  });
}

export function backendPlayerEq(
  bands: number[],
  normalize: boolean,
): Promise<BackendPlayerState | null> {
  if (!backendServerOnline() || !backendHealth()?.audio) return Promise.resolve(null);
  return reqJson<BackendPlayerState>("/api/player/eq", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bands, normalize }),
  });
}

export function backendPlayerState(): Promise<BackendPlayerState | null> {
  return reqJson<BackendPlayerState>("/api/player/state", undefined, 1200);
}
