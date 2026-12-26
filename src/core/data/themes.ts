import type { AccentThemeId } from "../types/settings";

export const ACCENT_THEMES: Record<AccentThemeId, { label: string; hex: string }> = {
  mono: { label: "Monochrome", hex: "#ffffff" },
  amber: { label: "Sunset Amber", hex: "#f59e0b" },
  cobalt: { label: "Electric Blue", hex: "#60a5fa" },
  violet: { label: "Bloom Violet", hex: "#a78bfa" },
  emerald: { label: "Mint Emerald", hex: "#34d399" },
};
