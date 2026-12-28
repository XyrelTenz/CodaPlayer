import type { LyricLine, LyricWord } from "../../types/music";
import type { LyricsFetchResult } from "./types";
import { decodeXmlEntities, parseTimestamp } from "./utils";

const LRC_LINE_RE = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/;

function stripInlineTags(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseLrc(raw: string): LyricLine[] {
  const lines: LyricLine[] = [];
  for (const row of raw.split(/\r?\n/)) {
    const match = LRC_LINE_RE.exec(row.trim());
    if (!match) continue;
    const min = Number.parseInt(match[1], 10);
    const sec = Number.parseInt(match[2], 10);
    const frac = Number.parseInt((match[3] ?? "0").padEnd(3, "0"), 10) / 1000;
    const text = stripInlineTags(match[4]);
    if (!text) continue;
    lines.push({ time: min * 60 + sec + frac, text });
  }
  return lines.sort((a, b) => a.time - b.time);
}

export function buildPlainLyrics(plain: string): LyricLine[] {
  return plain
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((text) => ({ time: -1, text }));
}

function extractAttr(tag: string, name: string): string | null {
  const needle = `${name}="`;
  const start = tag.indexOf(needle);
  if (start === -1) return null;
  const valStart = start + needle.length;
  const end = tag.indexOf('"', valStart);
  if (end === -1) return null;
  return tag.slice(valStart, end);
}

export function parseTtml(ttml: string): LyricsFetchResult | null {
  const lines: LyricLine[] = [];
  let hasWordSync = false;
  let cursor = 0;

  while (cursor < ttml.length) {
    const pStart = ttml.indexOf("<p ", cursor);
    if (pStart === -1) break;
    const openEnd = ttml.indexOf(">", pStart);
    if (openEnd === -1) break;
    const openTag = ttml.slice(pStart, openEnd);
    const pClose = ttml.indexOf("</p>", openEnd);
    if (pClose === -1) break;
    const body = ttml.slice(openEnd + 1, pClose);
    cursor = pClose + 4;

    const beginAttr = extractAttr(openTag, "begin");
    const begin = beginAttr ? parseTimestamp(beginAttr) : null;
    if (begin === null) continue;
    const endAttr = extractAttr(openTag, "end");
    const end = endAttr ? (parseTimestamp(endAttr) ?? undefined) : undefined;

    const words: LyricWord[] = [];
    let sc = 0;
    while (sc < body.length) {
      const sStart = body.indexOf("<span ", sc);
      if (sStart === -1) break;
      const sOpenEnd = body.indexOf(">", sStart);
      if (sOpenEnd === -1) break;
      const sTag = body.slice(sStart, sOpenEnd);
      const sClose = body.indexOf("</span>", sOpenEnd);
      if (sClose === -1) break;
      const rawWord = decodeXmlEntities(body.slice(sOpenEnd + 1, sClose));
      const afterClose = sClose + 7;
      const nextChar = body[afterClose] ?? "";
      const spaceAfter = nextChar === " " || nextChar === "\t" || rawWord.endsWith(" ");
      sc = afterClose;

      const role = extractAttr(sTag, "ttm:role");
      if (role === "x-translation" || role === "x-roman" || role === "x-bg") continue;
      const text = rawWord.trim();
      if (!text || text.includes("<")) continue;

      const wbAttr = extractAttr(sTag, "begin");
      const weAttr = extractAttr(sTag, "end");
      const wb = wbAttr ? parseTimestamp(wbAttr) : null;
      const we = weAttr ? parseTimestamp(weAttr) : null;
      if (wb !== null && we !== null) {
        words.push({ text, start: wb, end: we, spaceAfter });
      }
    }

    let text = "";
    if (words.length > 0) {
      hasWordSync = true;
      text = words
        .map((w) => w.text + (w.spaceAfter ? " " : ""))
        .join("")
        .trim();
    } else {
      text = decodeXmlEntities(stripInlineTags(body));
    }
    if (!text) continue;

    lines.push({
      time: begin,
      end,
      text,
      words: words.length > 0 ? words : undefined,
      isBacking: false,
    });
  }

  if (lines.length === 0) return null;
  const sync = hasWordSync ? "word" : "line";
  return { lines, sync, source: sync };
}
