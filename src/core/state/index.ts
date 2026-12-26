import { hydrateLibrary } from "./library";
import { cleanupPlaybackTimers } from "./playback";
import { hydrateSettings } from "./settings";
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
}

export function cleanupAll() {
  cleanupPlaybackTimers();
  clearToastTimer();
}
