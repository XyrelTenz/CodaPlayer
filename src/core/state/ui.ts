import { platform, safeArea, signal, windowSize } from "nsh";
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

/** Whether this is the app for phones. A desktop window keeps the desktop's layout, however narrow. */
export const isMobile = () => platform.os === "android" || platform.os === "ios";
/** A desktop window too narrow for the mini player between the logo and the window's buttons. */
export const isSlimWindow = () => !isMobile() && (windowSize().width || 1280) < 560;
/** What everything lines up with on the left and right in the mobile view. */
export const MOBILE_EDGE = 16;
/** What the status bar and the home handle of a phone cover; the rest of the app goes under them. */
export const safeTop = () => (isMobile() ? safeArea().top : 0);
export const safeBottom = () => (isMobile() ? safeArea().bottom : 0);
export const mobileTop = () => safeTop() + MOBILE_EDGE;
/** The tab bar floats; the mini player sits on top of it, as wide. */
export const TAB_BAR_HEIGHT = 64;
export const MINI_PLAYER_GAP = 8;
export const tabBarBottom = () => Math.max(12, safeBottom() + 4);
/** Down to the mini player and a little more: what a page leaves free at its foot. */
export const mobileFoot = () => tabBarBottom() + 152;
/** The same for any window, where a desktop's page would leave `desktop` free. */
export const pageFoot = (desktop = 52) => {
  if (isMobile()) return mobileFoot();
  return isSlimWindow() ? 86 : desktop;
};
export const tabBarWidth = () => Math.min(420, (windowSize().width || 1280) - MOBILE_EDGE * 2);

export const nowPlayingOpen = signal(false);
export const nowPlayingPanel = signal<NowPlayingPanel>("lyrics");
/** Whether the panel has the cover's place, in a window with room for only one of them. */
export const nowPlayingPanelOpen = signal(false);
/** Whether the player's bar is out of its one button, in such a window. */
export const playerBarOpen = signal(false);

export function showPanel(panel: NowPlayingPanel) {
  nowPlayingPanel.set(panel);
  nowPlayingPanelOpen.set(true);
}
export const moreMenuOpen = signal(false);
export const volumePopoverOpen = signal(false);

export const settingsOpen = signal(false);
export const settingsSection = signal<SettingsSectionId>("audio-lab");
/** Whether the mobile view's search field is in use, over the moods. */
export const searchOpen = signal(false);
export const settingsListOpen = signal(false);
/** Whether a section was come to by that list, to go back to it. */
export const settingsFromList = signal(false);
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
  if (isMobile()) return;
  animateLayoutChange();
  sidebarExpanded.update((v) => !v);
}

export function openNowPlaying(panel?: NowPlayingPanel) {
  if (panel) showPanel(panel);
  else nowPlayingPanelOpen.set(false);
  closePlayerMenus();
  profilePopoverOpen.set(false);
  nowPlayingOpen.set(true);
}

/** Without a section, the mobile view starts at the list of them. */
export function openSettings(section?: SettingsSectionId) {
  settingsSection.set(section ?? "audio-lab");
  settingsListOpen.set(!section);
  settingsFromList.set(!section);
  settingsSubView.set("root");
  settingsSearch.set("");
  moreMenuOpen.set(false);
  profilePopoverOpen.set(false);
  settingsOpen.set(true);
}

/** What is open over the player: its bar, its menu and its volume. */
export function closePlayerMenus() {
  moreMenuOpen.set(false);
  volumePopoverOpen.set(false);
  playerBarOpen.set(false);
}
