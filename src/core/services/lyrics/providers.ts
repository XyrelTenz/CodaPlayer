import type { LyricLine, LyricsSync, LyricWord } from "../../types/music";
import { buildPlainLyrics, parseLrc, parseTtml } from "./parsers";
import type { LyricsFetchResult } from "./types";
import { fitsDuration } from "./timing";
import { cleanTitle, fetchJson, fetchText, norm } from "./utils";

interface WordApiResponse {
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

interface TtmlJsonResponse {
  ttml?: string;
}

interface UnisonResponse {
  success?: boolean;
  data?: {
    ttml?: string;
    lrc?: string;
  };
}

interface IsrcSearchEntry {
  isrc?: string;
  title?: string;
  name?: string;
  artist?: string;
  duration?: number;
}

interface LrcLibEntry {
  trackName?: string;
  artistName?: string;
  duration?: number;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

/** Past this gap in length two recordings are different cuts, whose timings do not match. */
const MAX_DURATION_GAP_SECS = 10;

const WORD_HOSTS = ["https://lyricsplus.binimum.org", "https://lyricsplus.prjktla.my.id"];

async function fetchWordSynced(
  title: string,
  artist: string,
  dur: number,
  videoId?: string,
): Promise<LyricsFetchResult | null> {
  for (const host of WORD_HOSTS) {
    const qs = new URLSearchParams({ title, artist });
    if (dur > 0) qs.set("duration", String(dur));
    if (videoId) qs.set("id", videoId);
    const data = await fetchJson<WordApiResponse>(`${host}/v2/lyrics/get?${qs.toString()}`);
    if (!data) continue;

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
        lines.push({
          time,
          end,
          text,
          words: words.length > 0 ? words : undefined,
          isBacking,
        });
      }
      if (lines.length > 0) {
        const sync = hasWords || data.type === "Word" ? "word" : "line";
        return { lines, sync, source: sync };
      }
    }

    if (data.syncedLyrics) {
      const parsed = parseLrc(data.syncedLyrics);
      if (parsed.length > 0) return { lines: parsed, sync: "line", source: "line" };
    }
  }
  return null;
}

async function fetchIsrcTtml(
  title: string,
  artist: string,
  dur: number,
): Promise<LyricsFetchResult | null> {
  const q = encodeURIComponent(`${title} ${artist}`);
  const raw = await fetchJson<IsrcSearchEntry[] | { hits?: IsrcSearchEntry[] }>(
    `https://lrc.red/search.json?q=${q}`,
  );
  const rows = Array.isArray(raw) ? raw : (raw?.hits ?? []);
  if (rows.length === 0) return null;

  const tt = norm(title);
  const ta = norm(artist);
  let best: { score: number; isrc: string } | null = null;
  for (const row of rows) {
    if (!row.isrc) continue;
    const ct = norm(row.title ?? row.name ?? "");
    const ca = norm(row.artist ?? "");
    let score = 0;
    if (ct === tt) score += 100;
    else if (ct && (ct.includes(tt) || tt.includes(ct))) score += 50;
    else continue;
    if (ca === ta) score += 80;
    else if (ca && (ca.includes(ta) || ta.includes(ca))) score += 45;
    if (typeof row.duration === "number" && dur > 0) {
      const diff = Math.abs(row.duration - dur);
      if (diff > MAX_DURATION_GAP_SECS) continue;
      if (diff <= 3) score += 45;
    }
    if (!best || score > best.score) best = { score, isrc: row.isrc };
  }
  if (!best) return null;
  const ttml = await fetchText(`https://lrc.red/s/${best.isrc}.ttml`);
  return ttml ? parseTtml(ttml) : null;
}

async function fetchPrimaryTtml(
  title: string,
  artist: string,
  dur: number,
): Promise<LyricsFetchResult | null> {
  const qs = new URLSearchParams({ s: title, a: artist });
  if (dur > 0) qs.set("d", String(dur));
  const data = await fetchJson<TtmlJsonResponse>(
    `https://lyrics-api.boidu.dev/getLyrics?${qs.toString()}`,
    8000,
  );
  return data?.ttml ? parseTtml(data.ttml) : null;
}

async function fetchSecondaryTtml(
  title: string,
  artist: string,
  dur: number,
  videoId?: string,
): Promise<LyricsFetchResult | null> {
  const url = videoId
    ? `https://unison.betterlyrics.org/lyrics?v=${encodeURIComponent(videoId)}`
    : `https://unison.betterlyrics.org/lyrics?song=${encodeURIComponent(title)}&artist=${encodeURIComponent(artist)}${dur > 0 ? `&duration=${dur}` : ""}`;
  const json = await fetchJson<UnisonResponse>(url);
  if (!json?.success || !json.data) return null;
  if (json.data.ttml) {
    const parsed = parseTtml(json.data.ttml);
    if (parsed) return parsed;
  }
  if (json.data.lrc) {
    const lines = parseLrc(json.data.lrc);
    if (lines.length > 0) return { lines, sync: "line", source: "line" };
  }
  return null;
}

async function fetchLineFallback(
  title: string,
  artist: string,
  durationSec: number,
): Promise<LyricsFetchResult | null> {
  const qs = new URLSearchParams({ track_name: title, artist_name: artist });
  const list = await fetchJson<LrcLibEntry[]>(`https://lrclib.net/api/search?${qs.toString()}`);
  if (!Array.isArray(list) || list.length === 0) return null;

  const tt = norm(title);
  const ta = norm(artist);
  let best: { score: number; result: LyricsFetchResult } | null = null;

  for (const dto of list) {
    const gap =
      durationSec > 0 && typeof dto.duration === "number" && Number.isFinite(dto.duration)
        ? Math.abs(dto.duration - durationSec)
        : null;
    let extracted: LyricsFetchResult | null = null;
    if (dto.syncedLyrics && (gap === null || gap <= MAX_DURATION_GAP_SECS)) {
      const lines = parseLrc(dto.syncedLyrics);
      if (lines.length > 0) extracted = { lines, sync: "line", source: "line" };
    } else if (dto.plainLyrics) {
      const lines = buildPlainLyrics(dto.plainLyrics);
      if (lines.length > 0) extracted = { lines, sync: "plain", source: "plain" };
    }
    if (!extracted) continue;

    const ct = norm(dto.trackName ?? "");
    const ca = norm(dto.artistName ?? "");
    let score = 0;
    if (ct === tt) score += 120;
    else if (ct && (ct.includes(tt) || tt.includes(ct))) score += 60;
    else continue;
    if (ca === ta) score += 90;
    else if (ca && (ca.includes(ta) || ta.includes(ca))) score += 50;
    if (extracted.sync === "line") score += 120;
    if (gap !== null) {
      if (gap <= 2.5) score += 60;
      else if (gap <= 6) score += 30;
      else if (gap > 20) score -= 90;
    }
    if (score >= 120 && (!best || score > best.score)) {
      best = { score, result: extracted };
    }
  }
  return best?.result ?? null;
}

const SYNC_RANK: Record<LyricsSync, number> = { word: 2, line: 1, plain: 0 };

/**
 * Asks every provider at once. `onBetter` gets each result that beats the ones before it, so
 * lyrics show as soon as anyone answers instead of waiting for the slowest provider; the
 * promise settles on the first word-synced hit, or on the best once all have answered.
 */
export function raceLyricsProviders(
  title: string,
  artist: string,
  durationSec: number,
  videoId?: string,
  onBetter?: (result: LyricsFetchResult) => void,
): Promise<LyricsFetchResult | null> {
  const ct = cleanTitle(title);
  const ca = artist.split(/[·,]/)[0].trim();
  const dur = Math.round(durationSec);
  const vid = videoId && videoId.length === 11 ? videoId : undefined;

  // Most accurate timings first: breaks ties between results of the same sync
  const providers = [
    fetchWordSynced(ct, ca, dur, vid),
    fetchIsrcTtml(ct, ca, dur),
    fetchPrimaryTtml(ct, ca, dur),
    fetchSecondaryTtml(ct, ca, dur, vid),
    fetchLineFallback(ct, ca, durationSec),
  ];

  return new Promise((resolve) => {
    let best: { score: number; result: LyricsFetchResult } | null = null;
    let pending = providers.length;
    let settled = false;

    const settle = () => {
      settled = true;
      resolve(best?.result ?? null);
    };

    providers.forEach((provider, order) => {
      provider
        .catch(() => null)
        .then((result) => {
          pending -= 1;
          if (settled) return;
          if (result && result.lines.length > 0 && fitsDuration(result.lines, durationSec)) {
            const score = SYNC_RANK[result.sync] * providers.length + (providers.length - order);
            if (!best || score > best.score) {
              best = { score, result };
              onBetter?.(result);
            }
          }
          if (pending === 0 || best?.result.sync === "word") settle();
        });
    });
  });
}
