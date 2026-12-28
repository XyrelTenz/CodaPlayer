import { Animated, View, computed, createAnimatedValue, effect, reduceMotion } from "nsh";
import type { JSX } from "nsh";
import { EASE_OUT_EXPO } from "../../core/motion";

/** Loose enough to dip past its rest once: the hop a word makes as it is sung. */
const SPRING_BOUNCE = { stiffness: 420, damping: 13, mass: 1 } as const;
/** The soft leading edge of the light, in percent of the width. */
const EDGE = 16;

/**
 * Fills its content with light from the reading side as `fill` goes from 0 to 1, like a
 * progress bar in its shape, and hops as the light first reaches it.
 */
export function Sweep(props: {
  fill: number;
  /** How far it hops, in points. */
  lift: number;
  rtl?: boolean;
  dim: () => JSX.Element;
  lit: () => JSX.Element;
}) {
  // Steps too small to see are dropped, so only what is being lit restyles each frame
  const fill = computed(() => Math.round(props.fill * 60) / 60);
  const reached = computed(() => fill() > 0);

  const hop = createAnimatedValue(0);
  let wasReached = reached();
  effect(() => {
    const now = reached();
    if (now && !wasReached && !reduceMotion()) {
      Animated.sequence([
        Animated.timing(hop, { toValue: 1, duration: 110, easing: EASE_OUT_EXPO }),
        Animated.spring(hop, { toValue: 0, ...SPRING_BOUNCE }),
      ]).start();
    }
    wasReached = now;
  });

  const mask = () => {
    if (fill() >= 1) return "none";
    const edge = fill() * (100 + EDGE);
    const side = props.rtl ? "left" : "right";
    return `linear-gradient(to ${side}, #000 ${edge - EDGE}%, transparent ${edge}%)`;
  };

  return (
    <View
      style={{
        position: "relative",
        transform: [
          { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -props.lift] }) },
        ],
      }}
    >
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
