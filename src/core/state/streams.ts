import { backendResting, probeBackendServer } from "../services/audioBackend";
import { resolveTrackStream } from "../services/musicApi";
import type { Track } from "../types/music";

export type ResolvedStream = NonNullable<Awaited<ReturnType<typeof resolveTrackStream>>>;

/** Stream links stop working after some hours: look them up again well before that. */
const FRESH_MS = 20 * 60_000;
/** The pointer resting this long on a song means it may be picked; crossing it does not. */
const HOVER_MS = 180;

const streams = new Map<string, { at: number; found: Promise<ResolvedStream | null> }>();
let hoverTimer: number | undefined;

/**
 * Finds where a song streams from, sharing one lookup between preloading and playing it.
 * `failed`: what it found last did not play, so it looks for another.
 */
export function resolveStream(track: Track, failed = false): Promise<ResolvedStream | null> {
  const known = streams.get(track.id);
  if (!failed && known && Date.now() - known.at < FRESH_MS) return known.found;

  const entry = {
    at: Date.now(),
    found: probeBackendServer()
      .then(() => resolveTrackStream(track, failed))
      .catch(() => null),
  };
  streams.set(track.id, entry);
  entry.found.then((stream) => {
    // A miss may only be a bad moment: try again next time
    if (!stream && streams.get(track.id) === entry) {
      streams.delete(track.id);
    }
  });
  return entry.found;
}

/** Looks a song up before it is played, so that playing it starts at once. */
export async function preloadStream(track: Track | undefined): Promise<void> {
  if (!track || track.isLocal) return;
  await resolveStream(track);
}

/** Looks up a song that may never be played: only while the music sources take it well. */
export async function preloadGuess(track: Track): Promise<void> {
  if (!(await backendResting())) await preloadStream(track);
}

/** For `onMouseEnter` of anything that plays a song. */
export function preloadOnHover(track: Track) {
  if (hoverTimer !== undefined) clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => {
    hoverTimer = undefined;
    preloadGuess(track);
  }, HOVER_MS);
}

export function clearHoverTimer() {
  if (hoverTimer !== undefined) clearTimeout(hoverTimer);
  hoverTimer = undefined;
}
