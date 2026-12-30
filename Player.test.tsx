import { expect, open, test } from "nsh/test";
import { PLAYED } from "./src/testing/history";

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
    storage: PLAYED,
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

test("a narrow window shows the cover, the lyrics or the queue, one at a time", async () => {
  const { app, frame } = await openPlayer(680, 1071);
  const edge = frame("np-title").x;
  const title = frame("np-title").y;
  // The line to pull is for phones
  expect(frame("np-close").x).toBe(16);
  expect(frame("lyrics-list").x).toBe(edge);
  expect(frame("lyrics-list").height).toBeGreaterThan(700);
  expect(app.shows("id:np-toolbar")).toBe(false);

  await app.press("id:np-bar-btn");
  await app.wait(500);
  expect(app.shows("id:np-toolbar")).toBe(true);
  await app.press("id:np-bar-btn");
  await app.wait(500);
  expect(app.shows("id:np-toolbar")).toBe(false);

  await app.press("id:np-bar-btn");
  await app.wait(500);
  const bar = frame("np-toolbar");
  expect(bar.height).toBeGreaterThan(bar.width * 3);
  expect(bar.x + bar.width).toBe(680 - edge);
  await app.press("id:np-queue-btn");
  await app.wait(500);
  expect(app.shows("id:np-toolbar")).toBe(false);
  expect(app.shows("id:lyrics-list")).toBe(false);
  expect(app.shows("id:queue-pane")).toBe(true);

  // The same choice again puts it away, and the controls never move
  await app.press("id:np-bar-btn");
  await app.wait(500);
  await app.press("id:np-queue-btn");
  await app.wait(500);
  expect(app.shows("id:queue-pane")).toBe(false);
  expect(app.shows("id:np-cover")).toBe(true);
  expect(frame("np-title").y).toBe(title);

  await app.press("id:np-bar-btn");
  await app.wait(500);
  await app.press("id:np-more-btn");
  await app.wait(600);
  const menu = frame("more-popup-menu");
  expect(menu.x + menu.width).toBeLessThanOrEqual(bar.x);
  await app.press("id:np-bar-scrim", { position: { x: 20, y: 300 } });
  await app.wait(500);
  expect(app.shows("id:more-popup-menu")).toBe(false);
  expect(app.shows("id:np-toolbar")).toBe(false);
});

test("the menu stays under the player's buttons in the smallest window", async () => {
  const { app, frame } = await openPlayer(420, 520);
  await app.press("id:np-bar-btn");
  await app.wait(500);
  await app.press("id:np-more-btn");
  await app.wait(600);
  const menu = frame("more-popup-menu");
  const close = frame("np-close");
  expect(menu.y).toBeGreaterThan(close.y + close.height);
  expect(app.shows("text:Download")).toBe(true);
});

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

test("lyrics that arrive again, the same, leave the line being sung where it is", async () => {
  const { app, frame, online } = await openPlayer(630, 1066, false);
  await app.press(`label:${NEXT}`);
  await app.wait(1200);
  const list = frame("lyrics-list");
  const anchor = list.y + list.height * 0.3;
  expect(Math.abs(frame("lyrics-active").y - anchor)).toBeLessThan(1.5);

  Object.assign(online, { song: true, lyrics: true });
  await app.press("id:np-play-pause");
  await app.wait(1500);
  // They are the ones that arrived: the song's own have more lines
  expect(app.texts().join(" ")).not.toContain("wasted");
  expect(Math.abs(frame("lyrics-active").y - anchor)).toBeLessThan(1.5);

  await app.press("id:np-bar-btn");
  await app.wait(500);
  await app.press("id:np-queue-btn");
  await app.wait(600);
  await app.press("id:np-bar-btn");
  await app.wait(500);
  await app.press("id:np-lyrics-btn");
  await app.wait(600);
  expect(Math.abs(frame("lyrics-active").y - anchor)).toBeLessThan(1.5);
});

test("the window's buttons are gone while the player is open, and back once it closes", async () => {
  const { app } = await openPlayer(900, 760);
  expect(app.shows("id:window-controls")).toBe(false);
  await app.press("id:np-close");
  await app.wait(600);
  expect(app.shows("id:window-controls")).toBe(true);
});

test("from tablet size up an X in the corner closes the player, and pulling it down does not", async () => {
  const { app, frame } = await openPlayer(760, 900);
  const close = frame("np-close");
  expect([close.x, close.y]).toEqual([16, 16]);
  expect(frame("np-fullscreen").x).toBeGreaterThan(close.x + close.width);
  expect(app.shows("id:np-pull-top")).toBe(false);

  // To the cover alone, which in the mobile view can be pulled
  for (let i = 0; i < 2; i++) {
    await app.press("id:np-bar-btn");
    await app.wait(500);
    await app.press("id:np-queue-btn");
    await app.wait(500);
  }
  await app.drag("id:np-pull-cover", { y: 400 });
  await app.wait(900);
  expect(app.shows("id:np-title")).toBe(true);
  await app.press("id:np-close");
  await app.wait(900);
  expect(app.shows("id:np-title")).toBe(false);
});
