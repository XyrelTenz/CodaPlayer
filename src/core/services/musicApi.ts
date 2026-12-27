import type {
  ArtVariant,
  LyricLine,
  LyricWord,
  LyricsSource,
  LyricsSync,
  Track,
} from "../types/music";
import {
  backendLyrics,
  backendResolve,
  backendSearch,
  backendServerOnline,
  backendTrending,
} from "./audioBackend";

const AUDIUS_BASE = "https://api.audius.co/v1";
const AUDIUS_APP_NAME = "CodaPlayer";
const ITUNES_BASE = "https://itunes.apple.com";
const LRCLIB_BASE = "https://lrclib.net/api";
const CLIENT_UA = "CodaPlayer/1.0";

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

async function fetchJson<T>(url: string, headers?: Record<string, string>, timeoutMs = 8000): Promise<T | null> {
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

interface ItunesTrackDto {
  trackId: number;
  trackName: string;
  artistName: string;
  collectionName?: string;
  trackTimeMillis?: number;
  primaryGenreName?: string;
  releaseDate?: string;
  previewUrl?: string;
  artworkUrl100?: string;
}

interface LrcLibDto {
  id?: number;
  trackName?: string;
  artistName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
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
    isPreview: false,
    streamResolved: false,
    sourceLabel: "Full",
  };
}

function upgradeItunesArtwork(url?: string): string | undefined {
  if (!url) return undefined;
  return url.replace(/\/\d+x\d+bb\.(jpg|png|webp)$/i, "/600x600bb.$1");
}

function mapItunesTrack(item: ItunesTrackDto): Track | null {
  if (!item?.trackId || !item?.trackName || !item?.previewUrl) return null;
  const seed = String(item.trackId);
  const accents = FALLBACK_ACCENTS[hashIndex(seed, FALLBACK_ACCENTS.length)];
  const variant = FALLBACK_VARIANTS[hashIndex(item.trackName, FALLBACK_VARIANTS.length)];
  const year = item.releaseDate ? Number.parseInt(item.releaseDate.slice(0, 4), 10) : undefined;
  return {
    id: `itunes-${item.trackId}`,
    source: "itunes",
    sourceId: seed,
    title: item.trackName.trim(),
    artist: item.artistName?.trim() || "Unknown Artist",
    album: item.collectionName?.trim() || "Single",
    duration: Math.max(15, Math.round((item.trackTimeMillis ?? 30000) / 1000)),
    year: Number.isFinite(year) ? year : undefined,
    genre: item.primaryGenreName || "Pop",
    moods: [item.primaryGenreName || "Pop"],
    plays: 0,
    artVariant: variant,
    accentColors: accents,
    artworkUrl: upgradeItunesArtwork(item.artworkUrl100),
    audioUrl: item.previewUrl,
    isPreview: true,
    streamResolved: true,
    sourceLabel: "30s Preview",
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

export async function searchAudiusTracks(query: string, limit = 16): Promise<Track[]> {
  const q = query.trim();
  if (!q) return [];
  if (backendServerOnline()) {
    const viaBackend = await backendSearch(q, limit);
    if (viaBackend && viaBackend.length > 0) return viaBackend.filter((t) => !t.isPreview);
  }
  const data = await fetchJson<{ data?: AudiusTrackDto[] }>(
    `${AUDIUS_BASE}/tracks/search?query=${encodeURIComponent(q)}&app_name=${AUDIUS_APP_NAME}&limit=${limit}`,
  );
  if (!data?.data || !Array.isArray(data.data)) return [];
  return data.data.map(mapAudiusTrack).filter((t): t is Track => Boolean(t));
}

export async function searchItunesTracks(query: string, limit = 16): Promise<Track[]> {
  const q = query.trim();
  if (!q) return [];
  if (backendServerOnline()) {
    const viaBackend = await backendSearch(q, limit);
    if (viaBackend && viaBackend.length > 0) return viaBackend.filter((t) => t.isPreview);
  }
  const data = await fetchJson<{ results?: ItunesTrackDto[] }>(
    `${ITUNES_BASE}/search?term=${encodeURIComponent(q)}&entity=song&limit=${limit}`,
  );
  if (!data?.results || !Array.isArray(data.results)) return [];
  return data.results.map(mapItunesTrack).filter((t): t is Track => Boolean(t));
}

function normText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function pickBestTrackMatch(
  candidates: Track[],
  targetTitle: string,
  targetArtist: string,
): Track | null {
  const tt = normText(targetTitle);
  const ta = normText(targetArtist);
  let best: { score: number; track: Track } | null = null;
  for (const c of candidates) {
    const ct = normText(c.title);
    const ca = normText(c.artist);
    let score = 0;
    if (ct === tt) score += 120;
    else if (ct.includes(tt) || tt.includes(ct)) score += 65;
    else continue;
    if (ca === ta) score += 90;
    else if (ca.includes(ta) || ta.includes(ca)) score += 55;
    if (score >= 100 && (!best || score > best.score)) {
      best = { score, track: c };
    }
  }
  return best?.track ?? null;
}

export async function searchUnifiedTracks(query: string, limit = 16): Promise<Track[]> {
  const q = query.trim();
  if (!q) return [];
  if (backendServerOnline()) {
    const viaBackend = await backendSearch(q, limit);
    if (viaBackend && viaBackend.length > 0) return viaBackend;
  }
  const [audius, itunes] = await Promise.all([
    searchAudiusTracks(q, Math.min(limit, 12)),
    searchItunesTracks(q, Math.min(limit, 12)),
  ]);
  const merged: Track[] = [];
  const maxLen = Math.max(audius.length, itunes.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < audius.length) merged.push(audius[i]);
    if (i < itunes.length) merged.push(itunes[i]);
  }
  return merged;
}

export async function resolveTrackStream(track: Track): Promise<{
  audioUrl?: string;
  directUrl?: string;
  userAgent?: string;
  artworkUrl?: string;
  isPreview?: boolean;
  sourceLabel?: string;
  duration?: number;
} | null> {
  if (track.isLocal) {
    return track.audioUrl ? { audioUrl: track.audioUrl, directUrl: track.audioUrl, isPreview: false } : null;
  }

  if (backendServerOnline()) {
    const viaBackend = await backendResolve(track);
    if (viaBackend?.audioUrl) {
      return {
        audioUrl: viaBackend.audioUrl,
        directUrl: viaBackend.directUrl,
        userAgent: viaBackend.userAgent ?? undefined,
        artworkUrl: viaBackend.artworkUrl,
        isPreview: viaBackend.isPreview,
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
        isPreview: false,
        sourceLabel: "Full",
      };
    }
    return {
      audioUrl:
        track.audioUrl ||
        `${AUDIUS_BASE}/tracks/${encodeURIComponent(track.sourceId)}/stream?app_name=${AUDIUS_APP_NAME}`,
      isPreview: false,
      sourceLabel: "Full",
    };
  }

  // Already resolved iTunes preview URL
  if (track.source === "itunes" && track.audioUrl) {
    return {
      audioUrl: track.audioUrl,
      artworkUrl: track.artworkUrl,
      isPreview: true,
      sourceLabel: "30s Preview",
    };
  }

  // Bundled catalog track: resolve real commercial preview + official artwork from iTunes
  const cleanArtist = track.artist.split("·")[0].trim();
  const matches = await searchItunesTracks(`${track.title} ${cleanArtist}`, 10);
  const best = pickBestTrackMatch(matches, track.title, cleanArtist);
  if (best) {
    return {
      audioUrl: best.audioUrl,
      artworkUrl: best.artworkUrl,
      isPreview: true,
      sourceLabel: "30s Preview",
    };
  }

  // Secondary fallback: try Audius for a strict title/artist match (full-length)
  const audius = await searchAudiusTracks(`${track.title} ${cleanArtist}`, 8);
  const bestAudius = pickBestTrackMatch(audius, track.title, cleanArtist);
  if (bestAudius) {
    return resolveTrackStream(bestAudius);
  }

  return null;
}

const LRC_LINE_RE = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/;

export function parseLrc(raw: string): LyricLine[] {
  const lines: LyricLine[] = [];
  for (const row of raw.split(/\r?\n/)) {
    const match = LRC_LINE_RE.exec(row.trim());
    if (!match) continue;
    const min = Number.parseInt(match[1], 10);
    const sec = Number.parseInt(match[2], 10);
    const fracRaw = match[3] ?? "0";
    const frac = Number.parseInt(fracRaw.padEnd(3, "0"), 10) / 1000;
    const text = match[4].trim();
    if (!text) continue;
    lines.push({ time: min * 60 + sec + frac, text });
  }
  return lines.sort((a, b) => a.time - b.time);
}

function buildPlainLyrics(plain: string): LyricLine[] {
  return plain
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((text) => ({ time: -1, text }));
}

export interface LyricsFetchResult {
  lines: LyricLine[];
  sync: LyricsSync;
  source: LyricsSource;
}

function scoreAndExtractLyrics(
  candidates: LrcLibDto[],
  targetTitle: string,
  targetArtist: string,
  targetDuration: number,
): LyricsFetchResult | null {
  const tt = normText(targetTitle);
  const ta = normText(targetArtist);
  let best: { score: number; result: LyricsFetchResult } | null = null;

  for (const dto of candidates) {
    let extracted: LyricsFetchResult | null = null;
    if (dto.syncedLyrics) {
      const parsed = parseLrc(dto.syncedLyrics);
      if (parsed.length > 0) extracted = { lines: parsed, sync: "line", source: "line" };
    }
    if (!extracted && dto.plainLyrics) {
      const plain = buildPlainLyrics(dto.plainLyrics);
      if (plain.length > 0) extracted = { lines: plain, sync: "plain", source: "plain" };
    }
    if (!extracted) continue;

    const ct = normText(dto.trackName ?? "");
    const ca = normText(dto.artistName ?? "");
    let score = 0;
    if (ct === tt) score += 120;
    else if (ct && (ct.includes(tt) || tt.includes(ct))) score += 60;
    else continue;

    if (ca === ta) score += 90;
    else if (ca && (ca.includes(ta) || ta.includes(ca))) score += 50;

    if (extracted.sync === "line") score += 120;

    if (typeof dto.duration === "number" && Number.isFinite(dto.duration)) {
      const diff = Math.abs(dto.duration - targetDuration);
      if (diff <= 2.5) score += 60;
      else if (diff <= 6) score += 30;
      else if (diff > 20) score -= 90;
    }

    if (score >= 120 && (!best || score > best.score)) {
      best = { score, result: extracted };
    }
  }
  return best?.result ?? null;
}

interface YouLyPlusResponse {
  type?: string;
  lyrics?: Array<{
    time?: number;
    duration?: number;
    text?: string;
    syllabus?: Array<{
      time?: number;
      duration?: number;
      text?: string;
      isBackground?: boolean;
    }>;
  }>;
  syncedLyrics?: string;
}

async function fetchYouLyPlusDirect(track: Track): Promise<LyricsFetchResult | null> {
  const cleanArtist = track.artist.split(/[·,]/)[0].trim();
  const dur = Math.round(track.duration);
  const qs = new URLSearchParams({
    title: track.title,
    artist: cleanArtist,
    duration: String(dur),
  });
  if (track.source === "youtube" && track.sourceId) {
    qs.set("id", track.sourceId);
  }
  const data = await fetchJson<YouLyPlusResponse>(
    `https://lyricsplus.binimum.org/v2/lyrics/get?${qs.toString()}`,
    { "User-Agent": CLIENT_UA },
    7000,
  );
  if (!data) return null;
  if (Array.isArray(data.lyrics) && data.lyrics.length > 0) {
    const lines: LyricLine[] = [];
    let hasWords = false;
    for (const item of data.lyrics) {
      const startMs = item.time ?? 0;
      const durMs = item.duration ?? 0;
      const time = startMs / 1000;
      const end = durMs > 0 ? (startMs + durMs) / 1000 : undefined;
      const syls = item.syllabus ?? [];
      const words: LyricWord[] = [];
      let isBacking = false;
      let joined = "";
      if (syls.length > 0) {
        const apiSpaced = syls
          .slice(0, Math.max(0, syls.length - 1))
          .some((s) => (s.text ?? "").endsWith(" "));
        for (let i = 0; i < syls.length; i++) {
          const syl = syls[i];
          if (syl.isBackground) isBacking = true;
          const rawText = syl.text ?? "";
          const trimmed = rawText.trim();
          if (!trimmed) continue;
          const ws = (syl.time ?? startMs) / 1000;
          const wd = (syl.duration ?? 0) / 1000;
          const spaceAfter = apiSpaced ? rawText.endsWith(" ") : i + 1 < syls.length;
          joined += trimmed + (spaceAfter ? " " : "");
          words.push({
            text: trimmed,
            start: ws,
            end: wd > 0 ? ws + wd : ws + 0.25,
            spaceAfter,
          });
        }
        if (words.length > 0) hasWords = true;
      }
      const text = joined.trim() || (item.text ?? "").trim();
      if (!text) continue;
      lines.push({ time, end, text, words: words.length > 0 ? words : undefined, isBacking });
    }
    if (lines.length > 0) {
      return {
        lines,
        sync: hasWords || data.type === "Word" ? "word" : "line",
        source: hasWords || data.type === "Word" ? "word" : "line",
      };
    }
  }
  if (data.syncedLyrics) {
    const parsed = parseLrc(data.syncedLyrics);
    if (parsed.length > 0) return { lines: parsed, sync: "line", source: "line" };
  }
  return null;
}

const lyricsCache = new Map<string, LyricsFetchResult | null>();

export async function fetchLyricsForTrack(
  track: Track,
): Promise<LyricsFetchResult | null> {
  const cacheKey = `${track.artist.toLowerCase()}::${track.title.toLowerCase()}::${track.source === "youtube" ? track.sourceId ?? "" : ""}`;
  if (lyricsCache.has(cacheKey)) return lyricsCache.get(cacheKey) ?? null;

  if (backendServerOnline()) {
    const viaBackend = await backendLyrics(track);
    if (viaBackend && viaBackend.lines.length > 0) {
      lyricsCache.set(cacheKey, viaBackend);
      return viaBackend;
    }
  }

  const wordSynced = await fetchYouLyPlusDirect(track);
  if (wordSynced && wordSynced.lines.length > 0) {
    lyricsCache.set(cacheKey, wordSynced);
    return wordSynced;
  }

  const cleanArtist = track.artist.split("·")[0].trim();
  const headers = { "User-Agent": CLIENT_UA };
  const candidates: LrcLibDto[] = [];

  const structured = await fetchJson<LrcLibDto[]>(
    `${LRCLIB_BASE}/search?track_name=${encodeURIComponent(track.title)}&artist_name=${encodeURIComponent(cleanArtist)}`,
    headers,
    6500,
  );
  if (Array.isArray(structured)) candidates.push(...structured);

  if (candidates.length === 0) {
    const exact = await fetchJson<LrcLibDto>(
      `${LRCLIB_BASE}/get?artist_name=${encodeURIComponent(cleanArtist)}&track_name=${encodeURIComponent(track.title)}&duration=${Math.round(track.duration)}`,
      headers,
      6500,
    );
    if (exact) candidates.push(exact);
  }

  if (candidates.length === 0) {
    const list = await fetchJson<LrcLibDto[]>(
      `${LRCLIB_BASE}/search?q=${encodeURIComponent(`${track.title} ${cleanArtist}`)}`,
      headers,
      6500,
    );
    if (Array.isArray(list)) candidates.push(...list);
  }

  const matched = scoreAndExtractLyrics(candidates, track.title, cleanArtist, track.duration);
  lyricsCache.set(cacheKey, matched);
  return matched;
}
