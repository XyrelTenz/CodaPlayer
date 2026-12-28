import { Storage, openUrl, signal } from "nsh";
import {
  checkForUpdate,
  downloadUpdate,
  installAndRestart,
  type AppUpdate,
} from "nsh/updater";
import { stopBackendPlayback } from "./playback";

const STORAGE_SKIPPED_KEY = "codaplayer.skipped-update.v1";
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

export type UpdateStep = "offered" | "downloading" | "failed";

export const availableUpdate = signal<AppUpdate | null>(null);
export const updateDialogOpen = signal(false);
export const updateStep = signal<UpdateStep>("offered");
/** 0 to 1. */
export const updateProgress = signal(0);

let checkTimer: number | undefined;

/** How the last check the user asked for went. */
export const updateCheck = signal<"idle" | "checking" | "current" | "failed">("idle");

/** Looks for a new version because the user asks, so one they skipped counts as well. */
export async function checkForUpdatesNow() {
  if (updateCheck() === "checking" || updateStep() === "downloading") return;
  updateCheck.set("checking");
  try {
    const update = await checkForUpdate();
    if (update) offer(update);
    updateCheck.set(update ? "idle" : "current");
  } catch {
    updateCheck.set("failed");
  }
}

function offer(update: AppUpdate) {
  updateStep.set("offered");
  availableUpdate.set(update);
  updateDialogOpen.set(true);
}

async function check() {
  // Not over a download, and once per version: "Later" holds until the next launch
  if (updateStep() === "downloading") return;
  try {
    const update = await checkForUpdate();
    if (!update || update.version === availableUpdate()?.version) return;
    if ((await Storage.getItem(STORAGE_SKIPPED_KEY)) === update.version) return;
    offer(update);
  } catch {
    // Offline, or nothing is released yet: the next check tries again
  }
}

export function startUpdateChecks() {
  stopUpdateChecks();
  check();
  checkTimer = setInterval(check, CHECK_INTERVAL_MS);
}

export function stopUpdateChecks() {
  if (checkTimer !== undefined) clearInterval(checkTimer);
  checkTimer = undefined;
}

export function dismissUpdate() {
  if (updateStep() !== "downloading") updateDialogOpen.set(false);
}

export function skipUpdate() {
  const update = availableUpdate();
  if (update) Storage.setItem(STORAGE_SKIPPED_KEY, update.version).catch(() => {});
  dismissUpdate();
}

export async function installUpdate() {
  if (updateStep() === "downloading") return;
  updateProgress.set(0);
  updateStep.set("downloading");
  try {
    await downloadUpdate(({ received, total }) => {
      if (total) updateProgress.set(Math.min(1, received / total));
    });
    stopBackendPlayback();
    await installAndRestart();
  } catch {
    updateStep.set("failed");
  }
}

export function openReleasePage() {
  const update = availableUpdate();
  if (update) openUrl(releasePage(update.version)).catch(() => {});
}

export function releasePage(version: string) {
  return `https://github.com/XyrelTenz/CodaPlayer/releases/tag/v${version}`;
}
