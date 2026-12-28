import type { LyricLine, LyricWord } from "../../types/music";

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

/** Kana and Han are written without spaces: each character is a beat, and may wrap. */
const BEATS_RE = /[\u3040-\u30ff\u3400-\u9fff]|[^\s\u3040-\u30ff\u3400-\u9fff]+/g;

/** The longest a line is assumed to be sung for, when only the next line's start is known. */
function singableSecs(text: string): number {
  return 0.8 + text.length * 0.11;
}

/**
 * The words of a line with their times. Sources that only time whole lines get them spread
 * over the line by length, reaching the last word as the line ends.
 */
export function timedWords(line: LyricLine, next?: LyricLine): LyricWord[] {
  if (line.words && line.words.length > 0) return line.words;
  const beats = [...line.text.matchAll(BEATS_RE)];
  if (beats.length === 0) return [];

  const until = next && next.time > line.time ? next.time : Number.POSITIVE_INFINITY;
  const end = line.end ?? Math.min(until - 0.1, line.time + singableSecs(line.text));
  const span = Math.max(0.3, end - line.time);
  // Short words still take a moment to sing
  const weights = beats.map((beat) => beat[0].length + 1.5);
  const total = weights.reduce((sum, w) => sum + w, 0);

  let sung = 0;
  return beats.map((beat, i) => {
    const start = line.time + (sung / total) * span;
    sung += weights[i];
    const after = line.text[(beat.index ?? 0) + beat[0].length];
    return {
      text: beat[0],
      start,
      end: line.time + (sung / total) * span,
      spaceAfter: after !== undefined && /\s/.test(after),
    };
  });
}

/** How much of a span of time has passed, 0 to 1. */
export function progressBetween(start: number, end: number, time: number): number {
  return Math.max(0, Math.min(1, (time - start) / Math.max(0.05, end - start)));
}
