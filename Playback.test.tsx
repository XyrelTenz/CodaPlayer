import { expect, open, test } from "nsh/test";

const LINE = "Every streetlight painting amber on the hood";
const URL = "https://stream.test/song";

/** The app on the lyrics of a song that was just picked, with a player that never gets past buffering. */
const openBuffering = async (found: () => boolean = () => true, clock?: {}) => {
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
  const loads: number[] = [];
  const app = await open("./App.tsx", {
    width: 1280,
    height: 760,
    platform: "linux",
    colorScheme: "dark",
    clock,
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
          loads.push(startAt);
          Object.assign(player, {
            active: true,
            paused: false,
            buffering: true,
            currentTime: startAt,
          });
          return JSON.stringify(player);
        },
        "MusicCatalog.lyrics": () => null,
        "MusicCatalog.trending": () => "[]",
        "MusicCatalog.resting": () => true,
        "MusicCatalog.resolve": () =>
          found() ? JSON.stringify({ audioUrl: URL, directUrl: URL, sourceLabel: "Full" }) : null,
      },
    },
  });
  await app.press("id:card-recent-waste-of-time");
  await app.press("id:mini-lyrics");
  await app.waitFor("id:lyrics-list");
  await app.wait(1200);
  return { app, loads, player };
};

test("lyrics wait for the sound, and nothing on screen says that it is loading", async () => {
  const { app, loads, player } = await openBuffering();
  expect(loads).toEqual([0]);
  expect(app.texts()).toContain("0:00");
  expect(app.texts().join(" ")).not.toMatch(/connecting|buffering/i);

  await app.press(`label:${LINE}`);
  await app.wait(1300);
  expect(app.texts()).toContain("0:18");

  Object.assign(player, { buffering: false, currentTime: 20 });
  await app.waitUntil(() => app.texts().some((t) => /^0:2\d$/.test(t)));
});

test("a line picked before the song is found is where it starts", async () => {
  let found = false;
  const { app, loads } = await openBuffering(() => found);
  expect(loads).toEqual([]);

  await app.press(`label:${LINE}`);
  found = true;
  await app.press("id:np-play-pause");
  await app.waitUntil(() => loads.length > 0);
  expect(loads).toEqual([18]);
});
