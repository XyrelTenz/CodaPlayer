import { probeBackendServer } from "../services/audioBackend";
import { resolveTrackStream } from "../services/musicApi";
import type { Track } from "../types/music";

export type ResolvedStream = NonNullable<Awaited<ReturnType<typeof resolveTrackStream>>>;

/** Stream links stop working after some hours: look them up again well before that. */
const FRESH_MS = 20 * 60_000;
/** The pointer resting this long on a song means it may be picked; crossing it does not. */
const HOVER_MS = 70;

const streams = new Map<string, { at: number; found: Promise<ResolvedStream | null> }>();
let hoverTimer: number | undefined;

/** Finds where a song streams from, sharing one lookup between preloading and playing it. */
export function resolveStream(track: Track): Promise<ResolvedStream | null> {
  const known = streams.get(track.id);
  if (known && Date.now() - known.at < FRESH_MS) return known.found;

  const entry = {
    at: Date.now(),
    found: probeBackendServer()
      .then(() => resolveTrackStream(track))
      .catch(() => null),
  };
  streams.set(track.id, entry);
  entry.found.then((stream) => {
    // A miss or a preview may only be a bad moment: try for the full song next time
    if ((!stream || stream.isPreview) && streams.get(track.id) === entry) {
      streams.delete(track.id);
    }
  });
  return entry.found;
}

/** Looks a song up before it is played, so that playing it starts at once. */
export async function preloadStream(track: Track | undefined): Promise<void> {
  if (!track || track.isLocal || track.source === "itunes") return;
  await resolveStream(track);
}

/** For `onMouseEnter` of anything that plays a song. */
export function preloadOnHover(track: Track) {
  if (hoverTimer !== undefined) clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => {
    hoverTimer = undefined;
    preloadStream(track);
  }, HOVER_MS);
}

export function clearHoverTimer() {
  if (hoverTimer !== undefined) clearTimeout(hoverTimer);
  hoverTimer = undefined;
}
