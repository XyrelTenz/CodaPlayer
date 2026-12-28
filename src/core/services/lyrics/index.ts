import type { Track } from "../../types/music";
import { raceLyricsProviders } from "./providers";
import type { LyricsFetchResult } from "./types";

export { buildPlainLyrics, parseLrc, parseTtml } from "./parsers";
export {
  LINE_LEAD_SECS,
  WORD_LEAD_SECS,
  activeLineIndex,
  lineActivationTimes,
  lineEnd,
  progressBetween,
  syllables,
  timedWords,
} from "./timing";
export type { LyricsFetchResult } from "./types";

const cache = new Map<string, LyricsFetchResult>();

/** Finds the best lyrics of a track; `onBetter` gets the good-enough ones found on the way. */
export async function fetchLyricsForTrack(
  track: Track,
  onBetter?: (result: LyricsFetchResult) => void,
): Promise<LyricsFetchResult | null> {
  const videoId = track.source === "youtube" ? track.sourceId : undefined;
  // A preview clip's length says nothing about the song's
  const durationSec = track.isPreview ? 0 : track.duration;
  const key = [track.artist, track.title, videoId ?? "", Math.round(durationSec)]
    .join("::")
    .toLowerCase();
  const hit = cache.get(key);
  if (hit) return hit;

  const best = await raceLyricsProviders(
    track.title,
    track.artist,
    durationSec,
    videoId,
    onBetter,
  );
  if (best && best.lines.length > 0) {
    cache.set(key, best);
  }
  return best;
}
