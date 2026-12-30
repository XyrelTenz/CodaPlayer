import { backendPlayerEq, probeBackendServer } from "../services/audioBackend";
import { clearSearchTimer, hydrateLibrary, loadTrendingFeed, recentTracks } from "./library";
import { cleanupPlaybackTimers } from "./playback";
import { startPhoneSession } from "./phoneSession";
import { hydrateSettings, settings } from "./settings";
import { clearHoverTimer, preloadGuess } from "./streams";
import { clearToastTimer, isMobile } from "./ui";
import { startUpdateChecks, stopUpdateChecks } from "./updates";

export * from "./ui";
export * from "./settings";
export * from "./library";
export * from "./playback";
export * from "./updates";
export * from "./pages";
export { preloadOnHover } from "./streams";

/** How many of the last played songs are looked up at launch. */
const PRELOADED_RECENTS = 2;

/** Looks up the songs most likely to be played first, one at a time. */
async function preloadLikelyTracks() {
  for (const track of recentTracks().slice(0, PRELOADED_RECENTS)) {
    await preloadGuess(track);
  }
}

let hydrated = false;

export async function hydrateAll() {
  if (hydrated) return;
  hydrated = true;
  await Promise.all([hydrateSettings(), hydrateLibrary()]);
  if (isMobile()) startPhoneSession().catch(() => {});
  startUpdateChecks();
  probeBackendServer()
    .then((online) => {
      if (online) {
        const cur = settings();
        backendPlayerEq(cur.eqBands, cur.normalizeVolume).catch(() => {});
        preloadLikelyTracks().catch(() => {});
      }
      return loadTrendingFeed();
    })
    .catch(() => {});
}

export function cleanupAll() {
  cleanupPlaybackTimers();
  clearSearchTimer();
  clearHoverTimer();
  clearToastTimer();
  stopUpdateChecks();
}
