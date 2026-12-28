import { View, computed } from "nsh";
import type { JSX } from "nsh";

/** The soft leading edge of the light, in percent of the width. */
const EDGE = 16;

/**
 * Fills its content with light from the reading side as `fill` goes from 0 to 1, like a
 * progress bar in its shape.
 */
export function Sweep(props: {
  fill: number;
  rtl?: boolean;
  dim: () => JSX.Element;
  lit: () => JSX.Element;
}) {
  // Steps too small to see are dropped, so only what is being lit restyles each frame
  const fill = computed(() => Math.round(props.fill * 60) / 60);
  const reached = computed(() => fill() > 0);

  const mask = () => {
    if (fill() >= 1) return "none";
    const edge = fill() * (100 + EDGE);
    const side = props.rtl ? "left" : "right";
    return `linear-gradient(to ${side}, #000 ${edge - EDGE}%, transparent ${edge}%)`;
  };

  return (
    <View style={{ position: "relative" }}>
      {props.dim()}
      <View
        accessibilityElementsHidden
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          opacity: reached() ? 1 : 0,
          maskImage: mask(),
          pointerEvents: "none",
        }}
      >
        {props.lit()}
      </View>
    </View>
  );
}
