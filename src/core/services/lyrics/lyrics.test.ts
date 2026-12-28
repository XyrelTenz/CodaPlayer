import { expect, test } from "nsh/test";
import { parseLrc } from "./parsers";
import {
  LINE_LEAD_SECS,
  activeLineIndex,
  fitsDuration,
  lineActivationTimes,
  syllables,
  timedWords,
} from "./timing";

test("parseLrc applies the offset tag and repeated timestamps", () => {
  const lines = parseLrc("[ti:Song]\n[offset:+500]\n[00:10.00]Verse\n[00:20.50][01:00.25]Chorus");
  expect(lines).toEqual([
    { time: 9.5, text: "Verse" },
    { time: 20, text: "Chorus" },
    { time: 59.75, text: "Chorus" },
  ]);
});

test("lines light up ahead of the vocal without cutting the previous line short", () => {
  const starts = lineActivationTimes([
    { time: 10, text: "a", end: 12 },
    { time: 12.05, text: "b", end: 14 },
    { time: 20, text: "c" },
  ]);
  expect(starts).toEqual([10 - LINE_LEAD_SECS, 12.05 - (12.05 - 12), 20 - LINE_LEAD_SECS]);
});

test("activeLineIndex finds the last started line", () => {
  const starts = [1, 5, 5, 9];
  expect(activeLineIndex(starts, 0.5)).toBe(-1);
  expect(activeLineIndex(starts, 1)).toBe(0);
  expect(activeLineIndex(starts, 5)).toBe(2);
  expect(activeLineIndex(starts, 100)).toBe(3);
  expect(activeLineIndex([], 3)).toBe(-1);
});

test("fitsDuration rejects lyrics of a longer cut", () => {
  const lines = [{ time: 200, text: "outro" }];
  expect(fitsDuration(lines, 240)).toBe(true);
  expect(fitsDuration(lines, 180)).toBe(false);
  expect(fitsDuration(lines, 0)).toBe(true);
});

test("timedWords spreads a line-timed lyric through to its last word", () => {
  const words = timedWords({ time: 10, end: 13, text: "Won't go away" });
  expect(words.map((w) => w.text)).toEqual(["Won't", "go", "away"]);
  expect(words.map((w) => w.spaceAfter)).toEqual([true, true, false]);
  expect(words[0].start).toBe(10);
  expect(words[1].start).toBe(words[0].end);
  expect(words[2].end).toBe(13);
});

test("timedWords stops before the next line and not long after the words run out", () => {
  const last = (next: number) => timedWords({ time: 10, text: "Hey" }, { time: next, text: "b" })[0];
  expect(last(10.8).end).toBeLessThan(10.8);
  expect(last(60).end).toBeLessThan(12);
});

test("timedWords keeps a source's own word times and splits unspaced scripts", () => {
  const own = [{ text: "Hi", start: 1, end: 2, spaceAfter: false }];
  expect(timedWords({ time: 1, text: "Hi", words: own })).toEqual(own);
  expect(timedWords({ time: 1, end: 3, text: "君の名" }).map((w) => w.text)).toEqual([
    "君",
    "の",
    "名",
  ]);
});

test("syllables cuts words where they are sung", () => {
  const cut = (text: string) =>
    syllables({ text, start: 0, end: 1, spaceAfter: false })
      .map((s) => s.text)
      .join("-");
  const sung = [
    "a-way",
    "trou-bled",
    "some-thing",
    "lit-tle",
    "may-be",
    "cry-ing",
    "go-ing",
    "pla-ying",
    "be-yond",
    "(wan-ted)",
    "mo-ther",
    "Hu-wag",
    // One syllable, however long
    "don't",
    "loved,",
    "called",
    "breathe",
    "eyes",
    "bye",
    "the",
    // Not cut: joined letters, and nothing to go by
    "שלום",
    "123",
  ];
  expect(sung.map((word) => cut(word.replaceAll("-", "")))).toEqual(sung);
});

test("syllables share the word's time and keep its space at the end", () => {
  const parts = syllables({ text: "away", start: 2, end: 4, spaceAfter: true });
  expect(parts.map((p) => [p.start, p.end, Boolean(p.spaceAfter)])).toEqual([
    [2, 2.5, false],
    [2.5, 4, true],
  ]);
});
