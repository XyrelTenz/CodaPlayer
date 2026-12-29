import { Animated, createAnimatedValue, effect } from "nsh";

/** How long a row takes to answer, and how much longer each row further on takes. */
const LEAD_SECS = 0.075;
const TRAIL_SECS = 0.015;
const TRAIL_ROWS = 8;
/** Below 1 a row swings a little past its place before it rests. */
const BOUNCE = 0.62;
/** Rows this far from the line being sung are blurred and faint, or out of sight: they just move. */
const ROWS_BEFORE = 5;
const ROWS_AFTER = 14;

type AnimatedValue = ReturnType<typeof createAnimatedValue>;

/**
 * Moves the lyrics on like beads on a string: the list jumps to its new place at once while each
 * row is held where it was, then springs after it, the further on the later.
 */
export function createLyricsFlow() {
  // Rows chase one place that only ever adds up, so a new line never restarts a row on its way
  let place = 0;
  const list = createAnimatedValue(0);
  const rows = new Set<{ idx: () => number; at: AnimatedValue }>();

  return {
    /** How far the row at `idx` is from its place in the list, to translate it by. */
    row(idx: () => number) {
      const row = { idx, at: createAnimatedValue(place) };
      effect(() => {
        rows.add(row);
        return () => rows.delete(row);
      });
      return Animated.subtract(list, row.at);
    },

    /** The list just jumped by `distance` for the line at `active`; `together` moves every row alike. */
    follow(distance: number, active: number, farthest: number, together: boolean) {
      place += distance;
      list.set(place);
      const seen = Math.max(-farthest, Math.min(farthest, distance));
      for (const row of rows) {
        const ahead = row.idx() - active;
        if (ahead < -ROWS_BEFORE || ahead > ROWS_AFTER) {
          row.at.set(place);
          continue;
        }
        // A far seek slides in from nearby instead of racing past the whole song
        if (seen !== distance) row.at.set(place - seen);
        const behind = Math.max(0, distance > 0 ? ahead : -ahead);
        const secs = LEAD_SECS + (together ? 0 : TRAIL_SECS * Math.min(TRAIL_ROWS, behind));
        row.at.spring(place, { stiffness: 1 / secs ** 2, damping: (2 * BOUNCE) / secs, mass: 1 });
      }
    },
  };
}
