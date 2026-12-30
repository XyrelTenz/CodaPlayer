import type { SearchKind, SearchResults } from "../types/media";
import type { ArtVariant, Track } from "../types/music";
import {
  backendResolve,
  backendSearch,
  backendServerOnline,
  backendTrending,
  probeBackendServer,
} from "./audioBackend";

export { fetchLyricsForTrack, parseLrc, parseTtml } from "./lyrics";
export type { LyricsFetchResult } from "./lyrics";

const AUDIUS_BASE = "https://api.audius.co/v1";
const AUDIUS_APP_NAME = "CodaPlayer";

const FALLBACK_VARIANTS: ArtVariant[] = [
  "indigoWave",
  "cyanEclipse",
  "amberMist",
  "emeraldGlow",
  "violetRain",
  "nightRoad",
  "sunsetSil",
  "crimsonTape",
];

const FALLBACK_ACCENTS: Array<[string, string, string]> = [
  ["#60a5fa", "#1e293b", "#172536"],
  ["#f59e0b", "#451a03", "#2b1d14"],
  ["#a78bfa", "#2e1065", "#24193d"],
  ["#34d399", "#064e3b", "#122b26"],
  ["#f43f5e", "#4c0519", "#301622"],
  ["#38bdf8", "#0c4a6e", "#14293d"],
];

function hashIndex(seed: string, len: number): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return h % len;
}

async function fetchJson<T>(
  url: string,
  headers?: Record<string, string>,
  timeoutMs = 8000,
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface AudiusTrackDto {
  id: string;
  title: string;
  duration?: number;
  genre?: string;
  mood?: string | null;
  play_count?: number;
  release_date?: string | null;
  user?: { name?: string; handle?: string };
  artwork?: Record<string, string> | null;
}

function mapAudiusTrack(item: AudiusTrackDto): Track | null {
  if (!item?.id || !item?.title) return null;
  const art =
    item.artwork?.["480x480"] ||
    item.artwork?.["1000x1000"] ||
    item.artwork?.["150x150"] ||
    undefined;
  const accents = FALLBACK_ACCENTS[hashIndex(item.id, FALLBACK_ACCENTS.length)];
  const variant = FALLBACK_VARIANTS[hashIndex(item.title, FALLBACK_VARIANTS.length)];
  const year = item.release_date ? Number.parseInt(item.release_date.slice(0, 4), 10) : undefined;
  return {
    id: `audius-${item.id}`,
    source: "audius",
    sourceId: item.id,
    title: item.title.trim(),
    artist: item.user?.name?.trim() || item.user?.handle || "Unknown Artist",
    album: item.genre ? `${item.genre} · Full Track` : "Single",
    duration: Math.max(10, Math.round(item.duration ?? 180)),
    year: Number.isFinite(year) ? year : undefined,
    genre: item.genre || "Electronic",
    moods: item.mood ? [item.mood] : ["Chill"],
    plays: item.play_count ?? 0,
    artVariant: variant,
    accentColors: accents,
    artworkUrl: art,
    audioUrl: `${AUDIUS_BASE}/tracks/${encodeURIComponent(item.id)}/stream?app_name=${AUDIUS_APP_NAME}`,
    streamResolved: false,
    sourceLabel: "Full",
  };
}

export async function fetchAudiusTrending(limit = 14): Promise<Track[]> {
  if (backendServerOnline()) {
    const viaBackend = await backendTrending(limit);
    if (viaBackend && viaBackend.length > 0) return viaBackend;
  }
  const data = await fetchJson<{ data?: AudiusTrackDto[] }>(
    `${AUDIUS_BASE}/tracks/trending?app_name=${AUDIUS_APP_NAME}&limit=${limit}`,
  );
  if (!data?.data || !Array.isArray(data.data)) return [];
  return data.data.map(mapAudiusTrack).filter((t): t is Track => Boolean(t));
}

async function searchAudiusTracks(query: string, limit = 16): Promise<Track[]> {
  const q = query.trim();
  if (!q) return [];
  const data = await fetchJson<{ data?: AudiusTrackDto[] }>(
    `${AUDIUS_BASE}/tracks/search?query=${encodeURIComponent(q)}&app_name=${AUDIUS_APP_NAME}&limit=${limit}`,
  );
  if (!data?.data || !Array.isArray(data.data)) return [];
  return data.data.map(mapAudiusTrack).filter((t): t is Track => Boolean(t));
}

/** Searches through the native catalog, or Audius' songs alone without it. */
export async function searchCatalog(query: string, kind: SearchKind): Promise<SearchResults> {
  if (await probeBackendServer()) {
    const found = await backendSearch(query, kind);
    if (found) return found;
  }
  const songs = kind === "all" || kind === "songs" ? await searchAudiusTracks(query) : [];
  return { songs, videos: [], albums: [], artists: [], playlists: [] };
}

export async function resolveTrackStream(
  track: Track,
  failed = false,
): Promise<{
  audioUrl?: string;
  directUrl?: string;
  userAgent?: string;
  artworkUrl?: string;
  sourceLabel?: string;
  duration?: number;
} | null> {
  if (track.isLocal) {
    return track.audioUrl
      ? { audioUrl: track.audioUrl, directUrl: track.audioUrl }
      : null;
  }

  if (backendServerOnline()) {
    const viaBackend = await backendResolve(track, failed);
    if (viaBackend?.audioUrl) {
      return {
        audioUrl: viaBackend.audioUrl,
        directUrl: viaBackend.directUrl,
        userAgent: viaBackend.userAgent ?? undefined,
        artworkUrl: viaBackend.artworkUrl,
        sourceLabel: viaBackend.sourceLabel,
        duration: viaBackend.duration,
      };
    }
  }

  // Audius full-length stream: resolve signed CDN URL with no_redirect=true to avoid redirect issues
  if (track.source === "audius" && track.sourceId) {
    const direct = await fetchJson<{ data?: string }>(
      `${AUDIUS_BASE}/tracks/${encodeURIComponent(track.sourceId)}/stream?app_name=${AUDIUS_APP_NAME}&no_redirect=true`,
      undefined,
      6000,
    );
    if (direct?.data && direct.data.startsWith("http")) {
      return {
        audioUrl: direct.data,
        sourceLabel: "Full",
      };
    }
    return {
      audioUrl:
        track.audioUrl ||
        `${AUDIUS_BASE}/tracks/${encodeURIComponent(track.sourceId)}/stream?app_name=${AUDIUS_APP_NAME}`,
      sourceLabel: "Full",
    };
  }

  return null;
}
