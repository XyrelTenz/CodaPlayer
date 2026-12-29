import type { Bounds, Point, PressEvent } from "nsh";

/** The button a surface grows out of, as it shows in the window. */
export interface MorphSource<Icon = string> {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  fill?: string;
  icon?: Icon;
  iconSize?: number;
  iconColor?: string;
  /** Gone once the surface is open, as a row of the menu that closes: nothing to go back into. */
  leaves?: boolean;
}

/** Longer after a press than this, what opens was not opened by it. */
const PRESS_FRESH_MS = 250;

let pressed: { at: number; source: MorphSource } | null = null;

/** Remembers the pressed button, for the surface its press may open. */
export function notePress(e: PressEvent | undefined, shape: Omit<MorphSource, "x" | "y">) {
  pressed = null;
  // The keyboard and assistive technologies press without a place
  if (!e?.pagePosition || !(shape.width > 0) || (!e.pagePosition.x && !e.pagePosition.y)) return;
  pressed = {
    at: Date.now(),
    source: {
      ...shape,
      x: e.pagePosition.x - e.position.x,
      y: e.pagePosition.y - e.position.y,
    },
  };
}

/** The button just pressed, if any. */
export function takePress(): MorphSource | null {
  const press = pressed;
  pressed = null;
  return press && Date.now() - press.at < PRESS_FRESH_MS ? press.source : null;
}

/** A surface while it is its button: clipped to it, and moved over it. */
export interface Bead {
  clip: string;
  dx: number;
  dy: number;
  scale: number;
  /** The middle of the clipped part, in the surface: what it grows from. */
  origin: Point;
}

export const openClip = (radius: number) => `inset(0px 0px 0px 0px round ${radius}px)`;

const clamp = (value: number, max: number) => Math.min(Math.max(0, value), Math.max(0, max));

/** The part of a surface nearest to its button, shaped, scaled and moved to be that button. */
export function beadOf(
  at: Point,
  size: Bounds["size"],
  source: MorphSource,
  scale: number,
): Bead {
  const width = Math.min(source.width / scale, size.width);
  const height = Math.min(source.height / scale, size.height);
  const cx = source.x + source.width / 2;
  const cy = source.y + source.height / 2;
  const left = clamp(cx - at.x - width / 2, size.width - width);
  const top = clamp(cy - at.y - height / 2, size.height - height);
  const origin = { x: left + width / 2, y: top + height / 2 };
  const inset = [top, size.width - left - width, size.height - top - height, left]
    .map((edge) => `${edge.toFixed(1)}px`)
    .join(" ");
  return {
    clip: `inset(${inset} round ${(source.radius / scale).toFixed(1)}px)`,
    dx: cx - at.x - origin.x,
    dy: cy - at.y - origin.y,
    scale,
    origin,
  };
}

/** For a surface without a button: a little smaller than itself, in its place. */
export function softBead(size: Bounds["size"], radius: number): Bead {
  const x = (size.width * 0.06).toFixed(1);
  const y = (size.height * 0.06).toFixed(1);
  return {
    clip: `inset(${y}px ${x}px ${y}px ${x}px round ${radius + 8}px)`,
    dx: 0,
    dy: 12,
    scale: 1,
    origin: { x: size.width / 2, y: size.height / 2 },
  };
}
