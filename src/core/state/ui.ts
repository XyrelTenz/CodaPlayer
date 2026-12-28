import { signal } from "nsh";
import { animateLayoutChange } from "../motion";
import type { LibraryTab, NowPlayingPanel, ViewId } from "../types/music";
import type { SettingsSectionId } from "../types/settings";

export const activeView = signal<ViewId>("home");
export const libraryTab = signal<LibraryTab>("all");
export const sidebarExpanded = signal(false);
/** The sidebar floats: its width, and its distance from the window's edges. */
export const SIDEBAR_WIDTH = 60;
export const SIDEBAR_MARGIN = 12;
/** Where a screen's content starts while the sidebar is open. */
export const SIDEBAR_INSET = SIDEBAR_MARGIN + SIDEBAR_WIDTH + 24;

export const nowPlayingOpen = signal(false);
export const nowPlayingPanel = signal<NowPlayingPanel>("lyrics");
export const moreMenuOpen = signal(false);
export const volumePopoverOpen = signal(false);

export const settingsOpen = signal(false);
export const settingsSection = signal<SettingsSectionId>("audio-lab");
export const settingsSubView = signal<"root" | "equalizer" | "quality" | "transition">("root");
export const settingsSearch = signal("");

export const createPlaylistOpen = signal(false);
export const addToPlaylistTrackId = signal<string | null>(null);
export const songDetailsTrackId = signal<string | null>(null);
export const profilePopoverOpen = signal(false);

export const heroIndex = signal(0);
export const toastMessage = signal<string | null>(null);

let toastTimer: number | undefined;

export function showToast(msg: string) {
  toastMessage.set(msg);
  if (toastTimer !== undefined) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastMessage.set(null);
    toastTimer = undefined;
  }, 2400);
}

export function clearToastTimer() {
  if (toastTimer !== undefined) {
    clearTimeout(toastTimer);
    toastTimer = undefined;
  }
}

export function toggleSidebar() {
  animateLayoutChange();
  sidebarExpanded.update((v) => !v);
}

export function openNowPlaying(panel?: NowPlayingPanel) {
  if (panel) nowPlayingPanel.set(panel);
  moreMenuOpen.set(false);
  volumePopoverOpen.set(false);
  profilePopoverOpen.set(false);
  nowPlayingOpen.set(true);
}

export function openSettings(section: SettingsSectionId = "audio-lab") {
  settingsSection.set(section);
  settingsSubView.set("root");
  settingsSearch.set("");
  moreMenuOpen.set(false);
  profilePopoverOpen.set(false);
  settingsOpen.set(true);
}
