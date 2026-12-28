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

const VOWELS = "aeiouyàáâãäåæèéêëìíîïòóôõöøùúûüýÿ";
const LATIN_WORD_RE = /[a-zà-öø-ÿ]+/i;
/** Consonants that are one sound, or start a syllable together. */
const CLUSTER_RE = /^(?:[bcfgkp][lr]|[dt]r|[cgpstw]h|sh|qu|[cn]k|s[cklmnptw])/;
/** Endings after which an inner "e" is silent: some-thing, love-ly. */
const AFTER_SILENT_E_RE =
  /^(?:thing|time|one|body|where|how|what|day|ly|less|ness|ful|ment|self|selves)/;

/** Where the syllables of a word written in Latin letters start, by its spelling. */
function syllableStarts(word: string): number[] {
  const isPlainVowel = (i: number) => word[i] !== "y" && VOWELS.includes(word[i]);
  // "y" opens a syllable before a vowel, as in "you" and "beyond", but not in "crying"
  const isVowel = (i: number) =>
    word[i] === "y"
      ? !((i === 0 || isPlainVowel(i - 1)) && i + 1 < word.length && isPlainVowel(i + 1))
      : isPlainVowel(i);
  const isSilentE = (i: number) => {
    if (word[i] !== "e" || i === 0 || isVowel(i - 1)) return false;
    const rest = word.slice(i + 1);
    const before = word.slice(0, i);
    if (rest === "") return !/(?:[^aeiouyl]l|^mayb)$/.test(before);
    if (rest === "d") return !/(?:[td]|[^aeiouyl]l)$/.test(before);
    if (rest === "s") return !/(?:[cgsxz]|[cs]h|[^aeiouyl]l)$/.test(before);
    return AFTER_SILENT_E_RE.test(rest);
  };

  /** Each vowel sound, as where it starts and ends. */
  const nuclei: [number, number][] = [];
  for (let i = 0; i < word.length; i++) {
    if (!isVowel(i)) continue;
    let end = i + 1;
    while (end < word.length && isVowel(end) && !word.startsWith("ing", end)) end++;
    // A word always has a syllable, as "the" and "me" do
    if (!isSilentE(i) || (nuclei.length === 0 && end === word.length)) nuclei.push([i, end]);
    i = end - 1;
  }

  const starts = [0];
  for (let n = 1; n < nuclei.length; n++) {
    let from = nuclei[n - 1][1];
    const to = nuclei[n][0];
    // A silent "e" stays with the syllable it ends
    const silent = word.slice(from, to).lastIndexOf("e");
    if (silent >= 0) from += silent + 1;
    const between = word.slice(from, to);
    const whole = between.length < 2 || silent >= 0 || CLUSTER_RE.test(between);
    starts.push(whole ? from : from + 1);
  }
  return starts;
}

/**
 * A word cut into its syllables, sharing its time by length. Scripts whose letters join, or
 * that are already timed by character, stay whole.
 */
export function syllables(word: LyricWord): LyricWord[] {
  const core = LATIN_WORD_RE.exec(word.text);
  if (!core) return [word];
  const cuts = syllableStarts(core[0].toLowerCase()).map((at) => (at === 0 ? 0 : core.index + at));
  if (cuts.length === 1) return [word];
  const length = word.text.length;
  const span = word.end - word.start;
  return cuts.map((from, i) => {
    const to = cuts[i + 1] ?? length;
    return {
      text: word.text.slice(from, to),
      start: word.start + (from / length) * span,
      end: word.start + (to / length) * span,
      spaceAfter: i === cuts.length - 1 && word.spaceAfter,
    };
  });
}

/** How much of a span of time has passed, 0 to 1. */
export function progressBetween(start: number, end: number, time: number): number {
  return Math.max(0, Math.min(1, (time - start) / Math.max(0.05, end - start)));
}
