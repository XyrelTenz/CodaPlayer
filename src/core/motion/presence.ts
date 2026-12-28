import {
  createAnimatedValue,
  effect,
  reduceMotion,
  signal,
  type Accessor,
  type AnimatedValue,
  type Easing,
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
    enterEasing?: Easing;
    exitEasing?: Easing;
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
          easing: options?.enterEasing ?? EASE_OUT_EXPO,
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
        easing: options?.exitEasing ?? EASE_IN_EXIT,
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
export function createKeyedEntrance(keyAccessor: Accessor<unknown>, duration = 280): AnimatedValue {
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
