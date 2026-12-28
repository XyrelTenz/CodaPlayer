import {
  Animated,
  Easing,
  View,
  computed,
  createAnimatedValue,
  effect,
  reduceMotion,
  untracked,
} from "nsh";
import type { JSX } from "nsh";

/** A hop goes up in the first part of its time and floats down in the rest. */
const RISE = 0.42;
const HOP_EASE = Easing.inOut(Easing.sin);
/** A small correction of the clock may light the same thing twice; it hops once. */
const HOP_AGAIN_MS = 700;
/** The soft leading edge of the light, in percent of the width. */
const EDGE = 16;

/**
 * Fills its content with light from the reading side as `fill` goes from 0 to 1, like a
 * progress bar in its shape, and makes one smooth hop as the light first reaches it.
 */
export function Sweep(props: {
  fill: number;
  /** How far it hops, in points. */
  lift: number;
  /** How long the hop takes, in milliseconds. */
  hopMs?: number;
  rtl?: boolean;
  dim: () => JSX.Element;
  lit: () => JSX.Element;
}) {
  // Steps too small to see are dropped, so only what is being lit restyles each frame
  const fill = computed(() => Math.round(props.fill * 60) / 60);
  const reached = computed(() => fill() > 0);

  const hop = createAnimatedValue(0);
  let wasReached = reached();
  let hoppedAt = 0;
  effect(() => {
    const now = reached();
    const starts = now && !wasReached;
    wasReached = now;
    if (!starts) return;
    untracked(() => {
      // Seeking past something lights it without its turn having come
      if (props.fill >= 1 || reduceMotion() || Date.now() - hoppedAt < HOP_AGAIN_MS) return;
      hoppedAt = Date.now();
      const ms = props.hopMs ?? 480;
      Animated.sequence([
        Animated.timing(hop, { toValue: 1, duration: ms * RISE, easing: HOP_EASE }),
        Animated.timing(hop, { toValue: 0, duration: ms * (1 - RISE), easing: HOP_EASE }),
      ]).start();
    });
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
