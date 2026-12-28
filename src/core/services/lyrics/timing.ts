import type { LyricLine } from "../../types/music";

/**
 * How early a line lights up. The highlight and scroll need a moment to land, so starting
 * them exactly on the vocal always reads as late.
 */
export const LINE_LEAD_SECS = 0.2;

/** Covers the frame or two between computing a word's fill and it reaching the screen. */
export const WORD_LEAD_SECS = 0.035;

/** When a line stops being sung, if its source says. */
export function lineEnd(line: LyricLine): number | undefined {
  if (line.end !== undefined) return line.end;
  const words = line.words;
  return words && words.length > 0 ? words[words.length - 1].end : undefined;
}

/**
 * The time each line becomes active, non-decreasing so it can be binary searched. A line
 * leads its vocal by up to `LINE_LEAD_SECS`, without cutting the previous line short.
 */
export function lineActivationTimes(lines: LyricLine[]): number[] {
  const starts = lines.map((line, i) => {
    const prev = i > 0 ? lines[i - 1] : undefined;
    const prevEnd = prev ? lineEnd(prev) : undefined;
    const room = prevEnd === undefined ? LINE_LEAD_SECS : line.time - prevEnd;
    return line.time - Math.max(0, Math.min(LINE_LEAD_SECS, room));
  });
  for (let i = starts.length - 2; i >= 0; i--) {
    starts[i] = Math.min(starts[i], starts[i + 1]);
  }
  return starts;
}

/** The last line whose activation time has passed, or -1 before the first. */
export function activeLineIndex(activations: number[], time: number): number {
  let lo = 0;
  let hi = activations.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (activations[mid] <= time) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

/** Whether synced lines can belong to a track this long: a longer cut's timings drift. */
export function fitsDuration(lines: LyricLine[], durationSec: number): boolean {
  if (durationSec <= 0) return true;
  let last = -1;
  for (const line of lines) last = Math.max(last, line.time);
  return last <= durationSec + 2;
}
