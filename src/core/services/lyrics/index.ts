import type { Track } from "../../types/music";
import { raceLyricsProviders } from "./providers";
import type { LyricsFetchResult } from "./types";

export { buildPlainLyrics, parseLrc, parseTtml } from "./parsers";
export type { LyricsFetchResult } from "./types";

const cache = new Map<string, LyricsFetchResult>();

export async function fetchLyricsForTrack(
  track: Track,
): Promise<LyricsFetchResult | null> {
  const videoId = track.source === "youtube" ? track.sourceId : undefined;
  const key = `${track.artist.toLowerCase()}::${track.title.toLowerCase()}::${videoId ?? ""}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const best = await raceLyricsProviders(track.title, track.artist, track.duration, videoId);
  if (best && best.lines.length > 0) {
    cache.set(key, best);
  }
  return best;
}
