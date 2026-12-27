import type { LyricLine, LyricsSource, LyricsSync } from "../../types/music";

export interface LyricsFetchResult {
  lines: LyricLine[];
  sync: LyricsSync;
  source: LyricsSource;
}
