import { View, cleanup, keymap } from "nsh";
import { currentWindow } from "nsh/desktop";
import {
  addToPlaylistTrackId,
  cleanupAll,
  closePage,
  createPlaylistOpen,
  dismissUpdate,
  hydrateAll,
  isMobile,
  moreMenuOpen,
  nowPlayingOpen,
  nudge,
  openPages,
  openSettings,
  playerBarOpen,
  profilePopoverOpen,
  settingsOpen,
  showPanel,
  showView,
  skipNext,
  skipPrev,
  songDetailsTrackId,
  togglePlayPause,
  toggleSidebar,
  updateDialogOpen,
  volumePopoverOpen,
} from "../core/state";
import { FloatingPlayerPill } from "../features/chrome/FloatingPlayerPill";
import { SidebarDrawer } from "../features/chrome/SidebarDrawer";
import { TabBar } from "../features/chrome/TabBar";
import { keepInTray } from "../features/chrome/tray";
import { WindowControls } from "../features/chrome/WindowControls";
import { PageStack } from "../features/media/PageStack";
import { NowPlayingSheet } from "../features/now-playing/NowPlayingSheet";
import { SettingsSheet } from "../features/settings/SettingsSheet";
import { AddToPlaylistModal } from "../shared/overlays/AddToPlaylistModal";
import { CreatePlaylistModal } from "../shared/overlays/CreatePlaylistModal";
import { SongDetailsModal } from "../shared/overlays/SongDetailsModal";
import { ToastHost } from "../shared/overlays/ToastHost";
import { UpdateDialog } from "../shared/overlays/UpdateDialog";
import { Routes } from "./Routes";

export function AppShell() {
  hydrateAll();

  keymap.bind("space", () => togglePlayPause(), {
    when: "notEditing",
    overFocused: "pointer",
  });
  keymap.bind("mod+k", () => showView("search"));
  keymap.bind("mod+f", () => showView("search"));
  keymap.bind("mod+b", () => toggleSidebar());
  keymap.bind("mod+,", () => openSettings("audio-lab"));
  keymap.bind("left", () => nudge(-1), { when: "notEditing", repeat: true });
  keymap.bind("right", () => nudge(1), { when: "notEditing", repeat: true });
  keymap.bind("mod+left", () => skipPrev());
  keymap.bind("mod+right", () => skipNext());
  keymap.bind("mod+l", () => {
    nowPlayingOpen.set(true);
    showPanel("lyrics");
  });
  keymap.bind("escape", () => {
    if (updateDialogOpen()) dismissUpdate();
    else if (addToPlaylistTrackId()) addToPlaylistTrackId.set(null);
    else if (songDetailsTrackId()) songDetailsTrackId.set(null);
    else if (createPlaylistOpen()) createPlaylistOpen.set(false);
    else if (settingsOpen()) settingsOpen.set(false);
    else if (moreMenuOpen()) moreMenuOpen.set(false);
    else if (volumePopoverOpen()) volumePopoverOpen.set(false);
    else if (profilePopoverOpen()) profilePopoverOpen.set(false);
    else if (nowPlayingOpen() && playerBarOpen()) playerBarOpen.set(false);
    else if (nowPlayingOpen()) nowPlayingOpen.set(false);
    else if (openPages().length > 0) closePage();
  });
  keymap.bind("alt+left", () => closePage());

  keepInTray(currentWindow());
  cleanup(cleanupAll);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#000000",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <View
        desktop={{ windowDrag: true }}
        style={{
          pointerEvents: "auto",
          position: "absolute",
          top: 0,
          left: isMobile() ? 0 : 72,
          right: isMobile() ? 0 : 112,
          height: 16,
          zIndex: 35,
        }}
      />

      <Routes />

      <PageStack />

      <If when={isMobile()} else={<SidebarDrawer />}>
        <TabBar />
      </If>

      <FloatingPlayerPill />

      <NowPlayingSheet />

      <WindowControls />

      <SettingsSheet />

      <CreatePlaylistModal />
      <AddToPlaylistModal />
      <SongDetailsModal />
      <UpdateDialog />
      <ToastHost />
    </View>
  );
}
