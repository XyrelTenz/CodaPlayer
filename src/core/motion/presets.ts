import { Easing, LayoutAnimation, reduceMotion } from "nsh";

/** Material 3 Expressive emphasized deceleration */
export const EASE_EMPHASIZED = Easing.bezier(0.18, 0.9, 0.24, 1);

/** Silky expo-out for luxurious reveals */
export const EASE_OUT_EXPO = Easing.bezier(0.22, 1, 0.36, 1);

/** Clean weightless exit */
export const EASE_IN_EXIT = Easing.bezier(0.4, 0, 0.85, 0.55);

/** Velvety damped spring for sheets & modal surfaces */
export const SPRING_EXPRESSIVE = { stiffness: 260, damping: 28, mass: 1 } as const;

/** Material 3's spatial spring for content settling into place, just short of a bounce */
export const SPRING_SPATIAL = { stiffness: 380, damping: 34, mass: 1 } as const;

/** Crisp tactile spring for floating rail/drawer, pill & popovers */
export const SPRING_SNAPPY = { stiffness: 360, damping: 32, mass: 0.9 } as const;

/** Gentle atmospheric spring for drawer morph & hero drift */
export const SPRING_DRAWER = { stiffness: 290, damping: 31, mass: 0.95 } as const;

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
