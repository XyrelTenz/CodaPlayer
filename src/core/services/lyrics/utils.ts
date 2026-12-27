export const LYRICS_USER_AGENT = "CodaPlayer/1.0";

export function norm(raw: string): string {
  let out = "";
  let depth = 0;
  for (const ch of raw) {
    if (ch === "(" || ch === "[" || ch === "（" || ch === "【") {
      depth += 1;
    } else if ((ch === ")" || ch === "]" || ch === "）" || ch === "】") && depth > 0) {
      depth -= 1;
    } else if (depth === 0 && /[\p{L}\p{N}\s]/u.test(ch)) {
      out += ch.toLowerCase();
    }
  }
  return out.replace(/\s+/g, " ").trim();
}

export function cleanTitle(raw: string): string {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();
  for (const sep of [" (feat.", " [feat.", " - remastered", " (remastered"]) {
    const idx = lower.indexOf(sep);
    if (idx > 0) return trimmed.slice(0, idx).trim();
  }
  return trimmed;
}

export function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'");
}

export function parseTimestamp(raw: string): number | null {
  const clean = raw.trim().replace(/s$/, "");
  const parts = clean.split(":").map((p) => Number.parseFloat(p));
  if (parts.some((n) => !Number.isFinite(n))) return null;
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

export async function fetchJson<T>(url: string, timeoutMs = 7000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": LYRICS_USER_AGENT },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchText(url: string, timeoutMs = 7000): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": LYRICS_USER_AGENT },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
