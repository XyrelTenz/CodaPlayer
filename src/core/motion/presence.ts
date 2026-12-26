import {
  Animated,
  createAnimatedValue,
  effect,
  reduceMotion,
  signal,
  type Accessor,
  type AnimatedValue,
} from "nsh";
import { EASE_IN_EXIT, EASE_OUT_EXPO, SPRING_EXPRESSIVE } from "./presets";

export interface PresenceController {
  mounted: Accessor<boolean>;
  progress: AnimatedValue;
  interactive: Accessor<boolean>;
}

/** Keeps overlays, modals, and popovers mounted through their exit animation. */
export function createPresence(
  isOpen: Accessor<boolean>,
  options?: {
    enterDuration?: number;
    exitDuration?: number;
    useSpring?: boolean;
    spring?: { stiffness?: number; damping?: number; mass?: number };
    onEnter?: () => void;
    onExit?: () => void;
  },
): PresenceController {
  const initialOpen = isOpen();
  const mounted = signal(initialOpen);
  const progress = createAnimatedValue(initialOpen ? 1 : 0);
  let runId = 0;

  effect(() => {
    const open = isOpen();
    const id = ++runId;

    if (open) {
      mounted.set(true);
      options?.onEnter?.();

      if (reduceMotion()) {
        progress.set(1);
        return;
      }
      if (options?.useSpring) {
        progress.spring(1, options.spring ?? SPRING_EXPRESSIVE);
      } else {
        progress.timing(1, {
          duration: options?.enterDuration ?? 260,
          easing: EASE_OUT_EXPO,
        });
      }
      return;
    }

    if (!mounted()) return;
    options?.onExit?.();

    if (reduceMotion()) {
      progress.set(0);
      mounted.set(false);
      return;
    }

    progress
      .timing(0, {
        duration: options?.exitDuration ?? 180,
        easing: EASE_IN_EXIT,
      })
      .then((res) => {
        if (id === runId && res.finished && !isOpen()) {
          mounted.set(false);
        }
      });
  });

  return {
    mounted,
    progress,
    interactive: isOpen,
  };
}

/** Replays a smooth 0 -> 1 entrance curve whenever `keyAccessor()` changes. */
export function createKeyedEntrance(
  keyAccessor: Accessor<unknown>,
  duration = 280,
): AnimatedValue {
  const progress = createAnimatedValue(1);
  let first = true;

  effect(() => {
    void keyAccessor();
    if (reduceMotion()) {
      progress.set(1);
      return;
    }
    if (first) {
      first = false;
      progress.set(0);
      progress.timing(1, { duration, easing: EASE_OUT_EXPO });
      return;
    }
    progress.set(0);
    progress.timing(1, { duration, easing: EASE_OUT_EXPO });
  });

  return progress;
}

export function runStaggerIn(
  values: AnimatedValue[],
  stepMs = 24,
  duration = 250,
  delayMs = 0,
) {
  if (reduceMotion()) {
    for (const v of values) v.set(1);
    return;
  }
  for (const v of values) v.set(0);
  const anims = values.map((v) =>
    Animated.timing(v, { toValue: 1, duration, easing: EASE_OUT_EXPO }),
  );
  const seq =
    delayMs > 0
      ? Animated.sequence([Animated.delay(delayMs), Animated.stagger(stepMs, anims)])
      : Animated.stagger(stepMs, anims);
  seq.start();
}

export function runStaggerOut(
  values: AnimatedValue[],
  stepMs = 14,
  duration = 120,
) {
  if (reduceMotion()) {
    for (const v of values) v.set(0);
    return;
  }
  const anims = [...values]
    .reverse()
    .map((v) => Animated.timing(v, { toValue: 0, duration, easing: EASE_IN_EXIT }));
  Animated.stagger(stepMs, anims).start();
}
