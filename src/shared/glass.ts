import type { ViewStyle } from "nsh";

/** The look every page, panel and dialog shares: dark glass on black, white marks, cream accents. */
export const GLASS = {
  /** Edge of anything made of glass. */
  hairline: "rgba(255, 255, 255, 0.09)",
  /** Controls and rows lying on a page or a panel. */
  fill: "rgba(255, 255, 255, 0.06)",
  fillHover: "rgba(255, 255, 255, 0.11)",
  /** Panels that cover the page. */
  panel: "#141416",
  /** Light falling on the top of a pane. */
  sheen:
    "linear-gradient(to bottom, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 45%, rgba(255,255,255,0.015) 100%)",
  cream: "#e6e2da",
  text: "#ffffff",
  textQuiet: "rgba(255, 255, 255, 0.60)",
  icon: "rgba(255, 255, 255, 0.72)",
  /** On white and cream. */
  ink: "#0b0b0d",
} as const;

/** A pane of glass lying on a page. */
export const glassPane = (radius: number): ViewStyle => ({
  borderRadius: radius,
  backgroundColor: "rgba(255, 255, 255, 0.025)",
  backgroundImage: GLASS.sheen,
  borderWidth: 1,
  borderColor: GLASS.hairline,
});
