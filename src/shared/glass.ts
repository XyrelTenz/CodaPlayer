import type { ViewStyle } from "nsh";
import { isMobile } from "../core/state";

/** A card on the mobile view's black. */
export const CARD = "#161619";

/** The look every page, panel and dialog shares: dark glass on black, white marks, cream accents. */
export const GLASS = {
  hairline: "rgba(255, 255, 255, 0.09)",
  fill: "rgba(255, 255, 255, 0.06)",
  fillHover: "rgba(255, 255, 255, 0.11)",
  panel: "#141416",
  sheen:
    "linear-gradient(to bottom, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 45%, rgba(255,255,255,0.015) 100%)",
  cream: "#e6e2da",
  text: "#ffffff",
  textQuiet: "rgba(255, 255, 255, 0.60)",
  icon: "rgba(255, 255, 255, 0.72)",
  /** On white and cream. */
  ink: "#0b0b0d",
} as const;

/**
 * What a card is made of. Flat in the mobile view: a phone may have so few dark shades that
 * the glass's faint sheen, and any faint glow, comes out as a few hard bands.
 */
export const glassPane = (radius: number): ViewStyle =>
  isMobile()
    ? { borderRadius: radius, backgroundColor: CARD }
    : {
        borderRadius: radius,
        backgroundColor: "rgba(255, 255, 255, 0.025)",
        backgroundImage: GLASS.sheen,
        borderWidth: 1,
        borderColor: GLASS.hairline,
      };
