import { cleanup, effect } from "nsh";
import { Application, type MenuItem, Tray, type WindowRef } from "nsh/desktop";
import { backendPlayerShutdown } from "../../core/services/audioBackend";
import {
  currentTrack,
  isPlaying,
  playerStarted,
  settings,
  skipNext,
  skipPrev,
  stopBackendPlayback,
  togglePlayPause,
} from "../../core/state";
import trayIcon from "./tray.svg";

const playerItems = (song: string): MenuItem[] => [
  { label: song, disabled: true },
  { label: isPlaying() ? "Pause" : "Play", onSelect: () => togglePlayPause() },
  { label: "Next", onSelect: () => skipNext() },
  { label: "Previous", onSelect: () => skipPrev() },
  { type: "separator" },
];

async function quit() {
  // mpv is a program of its own: it must be gone before the app is
  await backendPlayerShutdown();
  Application.quit();
}

/**
 * With "Minimize to tray" on, closing `window` hides it and the music plays on. The tray icon, or
 * launching the app again, brings it back.
 */
export function keepInTray(window: WindowRef) {
  const open = () => window.focus();

  const unsubscribe = [
    window.on("closePress", () => {
      if (settings().minimizeToTray) window.hide();
      else stopBackendPlayback();
    }),
    window.on("close", () => stopBackendPlayback()),
    Application.on("reopen", open),
  ];

  effect(() => {
    const inTray = settings().minimizeToTray;
    window.set({ closeOnPress: !inTray });
    if (!inTray) {
      Tray.set(null);
      return;
    }
    const track = currentTrack();
    const song = `${track.title} · ${track.artist}`;
    Tray.set({
      icon: trayIcon,
      tooltip: isPlaying() ? song : "CodaPlayer",
      onClick: open,
      menu: [
        ...(playerStarted() ? playerItems(song) : []),
        { label: "Open CodaPlayer", onSelect: open },
        { label: "Quit", onSelect: quit },
      ],
    });
  });

  cleanup(() => {
    for (const stop of unsubscribe) stop();
    Tray.set(null);
  });
}
