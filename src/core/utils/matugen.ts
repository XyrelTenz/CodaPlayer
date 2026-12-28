/** Lightweight Matugen-style tonal palette generator from track accent hex colors. */
export interface MatugenPalette {
  /** Primary luminous tone used for active lyrics, teardrop, and Material flower. */
  primary: string;
  /** Brighter highlight stop for glossy droplet sheen & flower center. */
  primaryLight: string;
  /** Deeper saturated stop for flower & droplet rim depth. */
  primaryDeep: string;
  /** Subtle deep backdrop tint harmonized with the primary hue. */
  surfaceTint: string;
  /** Soft translucent bloom behind active lyric text. */
  lyricGlow: string;
  /** Soft outer halo radiating from the rotating flower on OLED black. */
  halo: string;
  /** High-contrast dark ink over `primary`. */
  onPrimary: string;
  /** Material surfaces tinted by the track, from the page up. */
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  /** Fill of selected and secondary controls, and its ink. */
  secondaryContainer: string;
  onSecondaryContainer: string;
  /** Text and icons on surfaces: main, and quieter. */
  onSurface: string;
  onSurfaceVariant: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.slice(0, 6);
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return [215, 155, 247]; // soft lilac fallback
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

function toHex(r: number, g: number, b: number): string {
  const f = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${f(r)}${f(g)}${f(b)}`;
}

export function deriveMatugenPalette(accents: [string, string, string]): MatugenPalette {
  const [r, g, b] = hexToRgb(accents[0]);
  const [h, rawS] = rgbToHsl(r, g, b);

  // Neutral covers fall back softly to luminous lavender-white
  const sat = rawS < 0.08 ? 0.42 : clamp(rawS * 0.92, 0.48, 0.78);
  const hue = rawS < 0.08 ? 0.78 : h;

  const pRgb = hslToRgb(hue, sat, 0.76);
  const lRgb = hslToRgb(hue, clamp(sat + 0.08, 0, 0.88), 0.88);
  const dRgb = hslToRgb(hue, clamp(sat + 0.06, 0, 0.86), 0.56);
  const tRgb = hslToRgb(hue, clamp(sat * 0.45, 0.14, 0.36), 0.15);

  // Material's neutrals: a trace of the hue, by lightness
  const neutral = (lightness: number, chroma = 0.3) =>
    toHex(...hslToRgb(hue, clamp(sat * chroma, 0.06, 0.34), lightness));

  return {
    primary: toHex(...pRgb),
    primaryLight: toHex(...lRgb),
    primaryDeep: toHex(...dRgb),
    surfaceTint: toHex(...tRgb),
    lyricGlow: `rgba(${pRgb[0]}, ${pRgb[1]}, ${pRgb[2]}, 0.52)`,
    halo: `rgba(${pRgb[0]}, ${pRgb[1]}, ${pRgb[2]}, 0.24)`,
    onPrimary: "#111114",
    surfaceContainer: neutral(0.1),
    surfaceContainerHigh: neutral(0.14),
    surfaceContainerHighest: neutral(0.19),
    secondaryContainer: neutral(0.27, 0.45),
    onSecondaryContainer: neutral(0.9, 0.45),
    onSurface: "#f4f2f7",
    onSurfaceVariant: neutral(0.78, 0.25),
  };
}
