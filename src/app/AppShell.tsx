import { View, cleanup, keymap } from "nsh";
import { currentWindow } from "nsh/desktop";
import { createKeyedEntrance } from "../core/motion";
import {
  activeView,
  addToPlaylistTrackId,
  cleanupAll,
  createPlaylistOpen,
  hydrateAll,
  moreMenuOpen,
  nowPlayingOpen,
  nowPlayingPanel,
  openSettings,
  profilePopoverOpen,
  settingsOpen,
  skipNext,
  skipPrev,
  songDetailsTrackId,
  stopBackendPlayback,
  togglePlayPause,
  toggleSidebar,
  volumePopoverOpen,
} from "../core/state";
import { FloatingPlayerPill } from "../features/chrome/FloatingPlayerPill";
import { SidebarDrawer } from "../features/chrome/SidebarDrawer";
import { WindowControls } from "../features/chrome/WindowControls";
import { FoldersScreen } from "../features/folders/FoldersScreen";
import { HomeScreen } from "../features/home/HomeScreen";
import { LibraryScreen } from "../features/library/LibraryScreen";
import { NowPlayingSheet } from "../features/now-playing/NowPlayingSheet";
import { SearchScreen } from "../features/search/SearchScreen";
import { SettingsSheet } from "../features/settings/SettingsSheet";
import { AddToPlaylistModal } from "../shared/overlays/AddToPlaylistModal";
import { CreatePlaylistModal } from "../shared/overlays/CreatePlaylistModal";
import { SongDetailsModal } from "../shared/overlays/SongDetailsModal";
import { ToastHost } from "../shared/overlays/ToastHost";

export function AppShell() {
  hydrateAll();

  const routeAnim = createKeyedEntrance(activeView, 260);

  keymap.bind("space", () => togglePlayPause(), {
    when: "notEditing",
    overFocused: "pointer",
  });
  keymap.bind("mod+k", () => activeView.set("search"));
  keymap.bind("mod+f", () => activeView.set("search"));
  keymap.bind("mod+b", () => toggleSidebar());
  keymap.bind("mod+,", () => openSettings("audio-lab"));
  keymap.bind("mod+left", () => skipPrev());
  keymap.bind("mod+right", () => skipNext());
  keymap.bind("mod+l", () => {
    nowPlayingOpen.set(true);
    nowPlayingPanel.set("lyrics");
  });
  keymap.bind("escape", () => {
    if (addToPlaylistTrackId()) addToPlaylistTrackId.set(null);
    else if (songDetailsTrackId()) songDetailsTrackId.set(null);
    else if (createPlaylistOpen()) createPlaylistOpen.set(false);
    else if (settingsOpen()) settingsOpen.set(false);
    else if (moreMenuOpen()) moreMenuOpen.set(false);
    else if (volumePopoverOpen()) volumePopoverOpen.set(false);
    else if (profilePopoverOpen()) profilePopoverOpen.set(false);
    else if (nowPlayingOpen()) nowPlayingOpen.set(false);
  });

  const stopUnsubs: Array<() => void> = [];
  try {
    const win = currentWindow();
    stopUnsubs.push(win.on("closePress", () => stopBackendPlayback()));
    stopUnsubs.push(win.on("close", () => stopBackendPlayback()));
  } catch {
    // non-desktop host
  }

  cleanup(() => {
    for (const unsub of stopUnsubs) unsub();
    cleanupAll();
  });

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#000000",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Frameless window drag strip */}
      <View
        desktop={{ windowDrag: true }}
        style={{
          pointerEvents: "auto",
          position: "absolute",
          top: 0,
          left: 72,
          right: 112,
          height: 16,
          zIndex: 35,
        }}
      />

      {/* Main Routed Content Stage */}
      <View
        style={{
          flex: 1,
          opacity: routeAnim,
          transform: [
            {
              translateY: routeAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [10, 0],
              }),
            },
          ],
        }}
      >
        {/* Kept while other screens show: drawing its artwork again on return drops frames */}
        <View
          accessibilityElementsHidden={activeView() !== "home"}
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            // Not `display: none`, which lets go of what was drawn
            visibility: activeView() === "home" ? "visible" : "hidden",
            pointerEvents: activeView() === "home" ? "auto" : "none",
          }}
        >
          <HomeScreen />
        </View>
        <If when={activeView() === "library"}>
          <LibraryScreen />
        </If>
        <If when={activeView() === "search"}>
          <SearchScreen />
        </If>
        <If when={activeView() === "folders"}>
          <FoldersScreen />
        </If>
      </View>

      {/* Collapsible Frosted Vertical Sidebar Rail */}
      <SidebarDrawer />

      {/* Floating Top-Center Player Pill (Morph Source) */}
      <FloatingPlayerPill />

      {/* Fullscreen Stadium-Pill Morph Stage */}
      <NowPlayingSheet />

      {/* Floating Window Controls Pill */}
      <WindowControls />

      {/* Two-Pane Settings Modal */}
      <SettingsSheet />

      {/* Shared Animated Overlays */}
      <CreatePlaylistModal />
      <AddToPlaylistModal />
      <SongDetailsModal />
      <ToastHost />
    </View>
  );
}
