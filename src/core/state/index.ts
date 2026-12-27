import { backendPlayerEq, probeBackendServer } from "../services/audioBackend";
import { clearSearchTimer, hydrateLibrary, loadTrendingFeed } from "./library";
import { cleanupPlaybackTimers } from "./playback";
import { hydrateSettings, settings } from "./settings";
import { clearToastTimer } from "./ui";

export * from "./ui";
export * from "./settings";
export * from "./library";
export * from "./playback";

let hydrated = false;

export async function hydrateAll() {
  if (hydrated) return;
  hydrated = true;
  await Promise.all([hydrateSettings(), hydrateLibrary()]);
  probeBackendServer()
    .then((online) => {
      if (online) {
        const cur = settings();
        backendPlayerEq(cur.eqBands, cur.normalizeVolume).catch(() => {});
      }
      return loadTrendingFeed();
    })
    .catch(() => {});
}

export function cleanupAll() {
  cleanupPlaybackTimers();
  clearSearchTimer();
  clearToastTimer();
}
