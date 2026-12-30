import { Storage, openUrl, platform, signal } from "nsh";
import {
  checkForUpdate,
  downloadUpdate,
  installAndRestart,
  type AppUpdate,
} from "nsh/updater";
import { stopBackendPlayback } from "./playback";

const STORAGE_SKIPPED_KEY = "codaplayer.skipped-update.v1";
const STORAGE_SNOOZED_KEY = "codaplayer.snoozed-update.v1";
const SNOOZE_MS = 24 * 60 * 60 * 1000;
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

/** "blocked": the phone does not let the app install anything yet. */
export type UpdateStep = "offered" | "downloading" | "failed" | "blocked";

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

/** Until when this version is not to be offered: 0 when nothing was asked. */
async function snoozedUntil(version: string): Promise<number> {
  try {
    const saved = JSON.parse((await Storage.getItem(STORAGE_SNOOZED_KEY)) ?? "null");
    return saved?.version === version ? Number(saved.until) || 0 : 0;
  } catch {
    return 0;
  }
}

async function check() {
  // Not over a download, and once per version: closed, it is offered again at the next launch
  if (updateStep() === "downloading") return;
  try {
    const update = await checkForUpdate();
    if (!update) return;
    const snoozed = await snoozedUntil(update.version);
    if (snoozed > Date.now()) return;
    if (!snoozed && update.version === availableUpdate()?.version) return;
    if (snoozed) Storage.removeItem(STORAGE_SNOOZED_KEY).catch(() => {});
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

/** Not today: it is offered again after a day. */
export function snoozeUpdate() {
  const update = availableUpdate();
  if (update) {
    const until = Date.now() + SNOOZE_MS;
    Storage.setItem(STORAGE_SNOOZED_KEY, JSON.stringify({ version: update.version, until })).catch(
      () => {},
    );
  }
  dismissUpdate();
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
    if (!isPhoneApp()) stopBackendPlayback();
    await installAndRestart();
    // A phone asks the user now, who may still say no
    if (isPhoneApp()) updateStep.set("offered");
  } catch (err) {
    const { code, message } = err as { code?: string; message?: string };
    const isBlocked = `${code} ${message}`.includes("ERR_NSH_UPDATE_PERMISSION_REQUIRED");
    updateStep.set(isBlocked ? "blocked" : "failed");
  }
}

export const isPhoneApp = () => platform.os === "android";

export function downloadInBrowser() {
  const update = availableUpdate();
  if (update) openUrl(update.url).catch(() => {});
}

export function openReleasePage() {
  const update = availableUpdate();
  if (update) openUrl(releasePage(update.version)).catch(() => {});
}

export function releasePage(version: string) {
  return `https://github.com/XyrelTenz/CodaPlayer/releases/tag/v${version}`;
}
