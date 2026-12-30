import { effect } from "nsh";
import {
  backendAttach,
  backendNextRemote,
  backendPlayerStop,
  backendSetSession,
  backendSessionKnown,
} from "../services/audioBackend";
import { songToKeep, trackMap } from "./library";
import {
  adoptSession,
  currentTrackId,
  isPlaying,
  playerStarted,
  queueIds,
  repeatMode,
  seekTo,
  shuffle,
  skipNext,
  skipPrev,
  sleepAt,
  togglePlayPause,
} from "./playback";
import { settings } from "./settings";

/** Keeps the phone told of what plays, for its controls and for once the app is closed. */
function shareSession() {
  let known = "";
  let shared = false;
  effect(() => {
    if (!playerStarted()) {
      if (shared) backendSessionKnown().then(() => backendPlayerStop());
      shared = false;
      known = "";
      return;
    }
    const map = trackMap();
    const queue = queueIds().flatMap((id) => {
      const track = map.get(id);
      return track ? [songToKeep(track)] : [];
    });
    const asText = JSON.stringify(queue);
    backendSetSession({
      queue: asText === known ? undefined : queue,
      index: queue.findIndex((t) => t.id === currentTrackId()),
      playing: isPlaying(),
      shuffle: shuffle(),
      repeat: repeatMode(),
      autoplay: settings().autoplay,
      sleepAt: sleepAt(),
    });
    known = asText;
    shared = true;
  });
}

function obey(command: string) {
  if (command === "play" && !isPlaying()) togglePlayPause();
  else if (command === "pause" && isPlaying()) togglePlayPause();
  else if (command === "next") skipNext();
  else if (command === "previous") skipPrev();
  else if (command.startsWith("seek:")) seekTo(Number(command.slice(5)));
}

/** Goes on with what plays already, and does what the notification, lock screen and headset ask. */
export async function startPhoneSession() {
  const running = await backendAttach();
  if (running) adoptSession(running);
  shareSession();
  for (let command = await backendNextRemote(); command; command = await backendNextRemote()) {
    obey(command);
  }
}
