import { Easing, LayoutAnimation, reduceMotion } from "nsh";

export const EASE_EMPHASIZED = Easing.bezier(0.18, 0.9, 0.24, 1);

export const EASE_OUT_EXPO = Easing.bezier(0.22, 1, 0.36, 1);

export const EASE_IN_EXIT = Easing.bezier(0.4, 0, 0.85, 0.55);

export const SPRING_EXPRESSIVE = { stiffness: 260, damping: 28, mass: 1 } as const;

/** Material 3's spatial spring for content settling into place, just short of a bounce */
export const SPRING_SPATIAL = { stiffness: 380, damping: 34, mass: 1 } as const;

export const SPRING_SNAPPY = { stiffness: 360, damping: 32, mass: 0.9 } as const;

/** Small things landing: over once, then still. */
export const SPRING_POP = { stiffness: 420, damping: 19, mass: 1 } as const;

export function animateLayoutChange() {
  if (reduceMotion()) return;
  LayoutAnimation.configureNext({
    duration: 280,
    update: {
      type: "spring",
      stiffness: 300,
      damping: 32,
      mass: 0.95,
    },
  });
}
