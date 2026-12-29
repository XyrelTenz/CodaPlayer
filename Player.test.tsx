import { expect, open, test } from "nsh/test";

const FIRST = "Late night static humming down the wire";
const LINE = "Every streetlight painting amber on the hood";
const NEXT = "Chasing echoes through a summer town";
const SAME_LINES = [
  "[00:00.00] Late night static humming down the wire",
  "[00:18.00] Every streetlight painting amber on the hood",
  "[00:36.00] Chasing echoes through a summer town",
  "[00:54.00] Turn it up until the bassline shakes the floor",
].join("\n");
const URL = "https://stream.test/song";

type Frame = { x: number; y: number; width: number; height: number };

/** The app on the lyrics of a playing song, in a window of this size. */
const openPlayer = async (width: number, height: number, songFound = true) => {
  const player = {
    active: false,
    paused: true,
    currentTime: 0,
    duration: 185,
    buffering: false,
    ended: false,
    volume: 0.82,
    eqBands: [],
    normalize: false,
    error: null,
  };
  // The lyrics are the same lines as the song already has
  const online = { song: songFound, lyrics: false };
  const app = await open("./App.tsx", {
    network: {
      "*": (request) => {
        if (!online.lyrics || !request.url.includes("lrclib.net")) return { status: 404 };
        const entry = {
          trackName: "Waste Of Time",
          artistName: "FM Static",
          duration: 185,
          syncedLyrics: SAME_LINES,
        };
        return { body: JSON.stringify(request.url.includes("/search") ? [entry] : entry) };
      },
    },
    width,
    height,
    platform: "linux",
    colorScheme: "dark",
    modules: {
      "coda-native": {
        "AudioEngine.health": () => JSON.stringify({ ok: true, engine: "native", audio: true }),
        "AudioEngine.state": () => JSON.stringify(player),
        "AudioEngine.setPaused": () => JSON.stringify(player),
        "AudioEngine.setEq": () => JSON.stringify(player),
        "AudioEngine.seek": (seconds: number) => {
          player.currentTime = seconds;
          return JSON.stringify(player);
        },
        "AudioEngine.load": (_url: string, startAt: number) => {
          Object.assign(player, { active: true, paused: false, currentTime: startAt });
          return JSON.stringify(player);
        },
        "MusicCatalog.lyrics": () => null,
        "MusicCatalog.trending": () => "[]",
        "MusicCatalog.resting": () => true,
        "MusicCatalog.resolve": () =>
          online.song
            ? JSON.stringify({ audioUrl: URL, directUrl: URL, sourceLabel: "Full" })
            : null,
      },
    },
  });
  await app.press("id:card-recent-waste-of-time");
  await app.wait(300);
  await app.keyboard.press("ctrl+l");
  await app.waitFor("id:lyrics-list");
  await app.wait(1200);

  const frames = (match: (node: any) => boolean): Frame[] => {
    const found: Frame[] = [];
    const visit = (node: any) => {
      if (match(node)) found.push(node.frame);
      (node.children ?? []).forEach(visit);
    };
    [app.layoutTree()].flat().forEach(visit);
    return found;
  };
  const frame = (testID: string) => frames((n) => n.testID === testID)[0];
  return { app, player, frames, frame, online };
};

test("each sung line rests at the same height, whether or not notes come before it", async () => {
  const { app, player, frame } = await openPlayer(1280, 760);
  const list = frame("lyrics-list");
  const anchor = list.y + list.height * 0.3;
  for (const text of [LINE, NEXT, FIRST]) {
    await app.press(`label:${text}`);
    await app.wait(1200);
    expect(Math.abs(frame("lyrics-active").y - anchor)).toBeLessThan(1.5);
  }
  expect(player.currentTime).toBeLessThan(5);
});
