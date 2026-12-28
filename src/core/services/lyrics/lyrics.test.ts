import { expect, test } from "nsh/test";
import { parseLrc } from "./parsers";
import { LINE_LEAD_SECS, activeLineIndex, fitsDuration, lineActivationTimes } from "./timing";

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
