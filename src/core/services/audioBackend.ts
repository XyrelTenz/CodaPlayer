import { signal } from "nsh";
import { AudioEngine, MusicCatalog } from "coda-native";
import type { MediaPage, SearchKind, SearchResults } from "../types/media";
import type { Track } from "../types/music";

export interface BackendHealth {
  ok: boolean;
  engine: "native" | "builtin" | "proxy";
  audio: boolean;
  /** The desktop tiles windows, so it ignores minimize and maximize requests. */
  tilesWindows: boolean;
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

function parseJson<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function probeBackendServer(force = false): Promise<boolean> {
  if (backendServerOnline() && !force) return Promise.resolve(true);
  if (probePromise && !force) return probePromise;
  probePromise = (async () => {
    try {
      const raw = await AudioEngine.health();
      const info = parseJson<BackendHealth>(raw);
      probePromise = null;
      if (info?.ok) {
        backendHealth.set(info);
        backendServerOnline.set(true);
        return true;
      }
    } catch {
      probePromise = null;
    }
    backendHealth.set(null);
    backendServerOnline.set(false);
    return false;
  })();
  return probePromise;
}

export async function backendTrending(limit = 14): Promise<Track[] | null> {
  try {
    return parseJson<Track[]>(await MusicCatalog.trending(limit));
  } catch {
    return null;
  }
}

export async function backendSearch(
  query: string,
  kind: SearchKind,
): Promise<SearchResults | null> {
  try {
    return parseJson<SearchResults>(await MusicCatalog.search(query, kind));
  } catch {
    return null;
  }
}

/** The page of an artist, album or playlist. */
export async function backendPage(id: string): Promise<MediaPage | null> {
  try {
    return parseJson<MediaPage>(await MusicCatalog.page(id));
  } catch {
    return null;
  }
}

/** Whether lookups nobody asked for yet should wait: a music source turned some down. */
export async function backendResting(): Promise<boolean> {
  try {
    return await MusicCatalog.resting();
  } catch {
    return false;
  }
}

export async function backendResolve(track: Track): Promise<{
  audioUrl: string;
  directUrl: string;
  userAgent?: string | null;
  artworkUrl?: string;
  sourceLabel: string;
  duration?: number;
} | null> {
  try {
    const raw = await MusicCatalog.resolve(
      track.source ?? null,
      track.sourceId ?? null,
      track.title,
      track.artist,
    );
    return parseJson(raw);
  } catch {
    return null;
  }
}

export async function backendPlayerLoad(
  url: string,
  startAt = 0,
  volume = 0.82,
  userAgent?: string,
): Promise<BackendPlayerState | null> {
  try {
    const raw = await AudioEngine.load(url, startAt, volume, userAgent ?? null);
    return parseJson<BackendPlayerState>(raw);
  } catch {
    return null;
  }
}

export async function backendPlayerPause(paused: boolean): Promise<BackendPlayerState | null> {
  try {
    return parseJson<BackendPlayerState>(await AudioEngine.setPaused(paused));
  } catch {
    return null;
  }
}

export async function backendPlayerStop(): Promise<BackendPlayerState | null> {
  try {
    return parseJson<BackendPlayerState>(await AudioEngine.stop());
  } catch {
    return null;
  }
}

export async function backendPlayerShutdown(): Promise<void> {
  try {
    await AudioEngine.shutdown();
  } catch {}
}

export async function backendPlayerSeek(seconds: number): Promise<BackendPlayerState | null> {
  try {
    return parseJson<BackendPlayerState>(await AudioEngine.seek(seconds));
  } catch {
    return null;
  }
}

export async function backendPlayerVolume(volume: number): Promise<BackendPlayerState | null> {
  try {
    return parseJson<BackendPlayerState>(await AudioEngine.setVolume(volume));
  } catch {
    return null;
  }
}

export async function backendPlayerEq(
  bands: number[],
  normalize: boolean,
): Promise<BackendPlayerState | null> {
  if (!backendServerOnline() || !backendHealth()?.audio) return null;
  try {
    return parseJson<BackendPlayerState>(await AudioEngine.setEq(JSON.stringify(bands), normalize));
  } catch {
    return null;
  }
}

export async function backendPlayerState(): Promise<BackendPlayerState | null> {
  try {
    return parseJson<BackendPlayerState>(await AudioEngine.state());
  } catch {
    return null;
  }
}
