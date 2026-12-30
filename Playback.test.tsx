import { expect, open, test } from "nsh/test";
import { PLAYED } from "./src/testing/history";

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
    storage: PLAYED,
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

test("the arrow keys move the song by 5 seconds, adding up while they go on", async () => {
  const { app, player } = await openBuffering(undefined, {});
  expect(app.shows("id:nudge-pill")).toBe(false);
  // Else each press waits until the keys count as resting
  await app.clock!.pause();

  for (const sum of ["+5", "+10", "+15", "+20"]) {
    await app.keyboard.press("right");
    expect(app.texts()).toContain(sum);
    await app.clock!.runFor(180);
  }
  expect(player.currentTime).toBe(20);
  expect(app.texts()).toContain("0:20");

  // Turning around counts from nothing again
  await app.keyboard.press("left");
  expect(app.texts()).toContain("\u22125");
  expect(player.currentTime).toBe(15);

  await app.clock!.runFor(1400);
  expect(app.shows("id:nudge-pill")).toBe(false);
});

test("the arrow keys stop at the start of the song and never skip past its end", async () => {
  const { app, player } = await openBuffering(undefined, {});
  await app.keyboard.press("left");
  await app.wait(200);
  expect(app.shows("id:nudge-pill")).toBe(false);

  await app.press("label:Let the speakers carry us back home");
  for (let i = 0; i < 12; i++) {
    await app.keyboard.press("right");
    await app.wait(180);
  }
  expect(player.currentTime).toBe(184);
  expect(app.texts()).toContain("Waste Of Time");
});

test("lyrics neither run ahead nor jump back while a seek waits for its sound", async () => {
  const { app, player } = await openBuffering();
  Object.assign(player, { buffering: false, currentTime: 3 });
  await app.waitUntil(() => app.texts().includes("0:03"));

  // The place is not loaded yet: silent until the player says otherwise
  player.buffering = true;
  await app.press(`label:${LINE}`);
  const shown = new Set<string>();
  for (let i = 0; i < 8; i++) {
    await app.wait(100);
    shown.add(app.texts().find((t) => /^0:\d\d$/.test(t)) ?? "");
  }
  expect([...shown]).toEqual(["0:18"]);

  Object.assign(player, { buffering: false, currentTime: 19 });
  await app.waitUntil(() => app.texts().includes("0:19"));
});

/** The app on a phone, whose own player plays what the native side finds. */
const openPhone = async (resolve: (failed: boolean) => string | null) => {
  const lookups: boolean[] = [];
  const app = await open("./App.tsx", {
    storage: PLAYED,
    width: 390,
    height: 844,
    platform: "android",
    colorScheme: "dark",
    modules: {
      "coda-native": {
        "AudioEngine.health": () => JSON.stringify({ ok: true, engine: "builtin", audio: false }),
        "AudioEngine.setPaused": () => "{}",
        "MusicCatalog.lyrics": () => null,
        "MusicCatalog.trending": () => "[]",
        "MusicCatalog.resting": () => true,
        "MusicCatalog.resolve": (
          _source: string | null,
          _id: string | null,
          title: string,
          _artist: string,
          failed: boolean,
        ) => {
          if (title === "Waste Of Time") lookups.push(failed);
          const url = resolve(failed);
          return url && JSON.stringify({ audioUrl: url, directUrl: url, sourceLabel: "Full" });
        },
      },
    },
  });
  const opened = () =>
    app
      .audio()
      .filter((call) => call.command === "open")
      .map((call) => call.src);
  return { app, lookups, opened };
};

test("on a phone a song that is not found stops and says so", async () => {
  const { app, opened } = await openPhone(() => null);
  await app.press("id:card-recent-waste-of-time");
  await app.wait(500);
  expect(app.texts().join(" ")).toContain("Couldn't play “Waste Of Time”");
  expect(app.shows("label:Play")).toBe(true);
  expect(opened()).toEqual([]);
});

test("on a phone a song goes on to the next one, also after a pause", async () => {
  const { app, opened } = await openPhone(() => URL);
  await app.press("id:card-recent-waste-of-time");
  await app.wait(500);
  expect(opened()).toEqual([URL]);
  await app.press("id:mini-play-pause");
  await app.wait(200);
  await app.press("id:mini-play-pause");
  await app.wait(300);
  await app.endAudio();
  await app.wait(500);
  expect(opened().length).toBe(2);
});

test("on a phone a stream that does not play gets one other try", async () => {
  const good = await openPhone((failed) => (failed ? URL : "ftp://stream.test/song"));
  await good.app.press("id:card-recent-waste-of-time");
  await good.app.wait(500);
  expect(good.lookups).toEqual([false, true]);
  expect(good.opened()).toEqual([URL]);
  expect(good.app.shows("label:Pause")).toBe(true);

  const bad = await openPhone(() => "ftp://stream.test/song");
  await bad.app.press("id:card-recent-waste-of-time");
  await bad.app.wait(500);
  expect(bad.lookups).toEqual([false, true]);
  expect(bad.app.texts().join(" ")).toContain("Couldn't play “Waste Of Time”");
});

/** The app on a phone that plays by itself, as Android does: also with the app closed. */
const openPlayingPhone = async (running: {} | null = null) => {
  const state = {
    active: true,
    paused: false,
    currentTime: 42,
    duration: 185,
    buffering: false,
    ended: false,
    volume: 0.82,
    error: null as string | null,
  };
  const sessions: any[] = [];
  const asked: string[] = [];
  let obey: (command: string) => void = () => {};
  const answer = () => JSON.stringify(state);
  const app = await open("./App.tsx", {
    storage: PLAYED,
    width: 390,
    height: 844,
    platform: "android",
    colorScheme: "dark",
    modules: {
      "coda-native": {
        "AudioEngine.health": () => JSON.stringify({ ok: true, engine: "builtin", audio: true }),
        "AudioEngine.attach": () => running && JSON.stringify({ ...running, state }),
        "AudioEngine.nextRemote": () => new Promise((resolve) => (obey = resolve)),
        "AudioEngine.setSession": (session: string) => void sessions.push(JSON.parse(session)),
        "AudioEngine.state": answer,
        "AudioEngine.setEq": answer,
        "AudioEngine.stop": () => (asked.push("stop"), answer()),
        "AudioEngine.setPaused": (paused: boolean) => {
          asked.push(paused ? "pause" : "resume");
          state.paused = paused;
          return answer();
        },
        "AudioEngine.seek": (seconds: number) => {
          asked.push(`seek ${seconds}`);
          state.currentTime = seconds;
          return answer();
        },
        "AudioEngine.load": () => {
          asked.push("load");
          Object.assign(state, { paused: false, ended: false, error: null, currentTime: 0 });
          return answer();
        },
        "MusicCatalog.lyrics": () => null,
        "MusicCatalog.trending": () => "[]",
        "MusicCatalog.resting": () => true,
        "MusicCatalog.resolve": () =>
          JSON.stringify({ audioUrl: URL, directUrl: URL, sourceLabel: "Full" }),
      },
    },
  });
  const press = async (command: string) => {
    obey(command);
    await app.wait(400);
  };
  return { app, state, sessions, asked, press };
};

test("a phone is told what plays, and its controls work the player", async () => {
  const { app, sessions, asked, press } = await openPlayingPhone();
  expect(sessions).toEqual([]);
  await app.press("id:card-recent-waste-of-time");
  await app.wait(500);
  expect(asked).toEqual(["load"]);
  const first = sessions[0];
  expect(first.queue[first.index].title).toBe("Waste Of Time");
  expect(first.queue[first.index].lyrics).toBe(undefined);
  expect(sessions.at(-1).playing).toBe(true);

  await press("pause");
  expect(asked.at(-1)).toBe("pause");
  expect(sessions.at(-1).playing).toBe(false);
  expect(app.shows("label:Play")).toBe(true);
  await press("play");
  expect(asked.at(-1)).toBe("resume");
  await press("seek:60");
  expect(asked.at(-1)).toBe("seek 60");
  await press("next");
  expect(asked.at(-1)).toBe("load");
  expect(sessions.at(-1).index).toBe(1);
});

test("a song that the phone's player gives up on gets one other try", async () => {
  const { app, state, asked } = await openPlayingPhone();
  await app.press("id:card-recent-waste-of-time");
  await app.wait(300);
  state.error = "Player error 1";
  await app.wait(500);
  expect(asked.filter((a) => a === "load").length).toBe(2);
  state.error = "Player error 1";
  await app.wait(500);
  expect(asked.filter((a) => a === "load").length).toBe(2);
  expect(app.texts().join(" ")).toContain("Couldn't play “Waste Of Time”");
});

test("opened again, the app goes on with what played on without it", async () => {
  const song = (id: string, title: string) => ({
    id,
    title,
    artist: "Someone",
    album: "Something",
    duration: 185,
    genre: "Pop",
    moods: [],
    plays: 0,
    artVariant: "highway",
    accentColors: ["#e88b35", "#354961", "#5a4b41"],
    source: "youtube",
    sourceId: id,
  });
  const { app, asked, sessions } = await openPlayingPhone({
    queue: [song("one", "First Song"), song("two", "Second Song")],
    index: 1,
    playing: true,
    shuffle: false,
    repeat: "off",
    autoplay: true,
    sleepAt: 0,
    started: ["two"],
  });
  await app.waitFor("id:mini-player");
  await app.wait(500);
  expect(app.texts()).toContain("Second Song");
  expect(app.shows("id:card-recent-two")).toBe(true);
  expect(app.shows("label:Pause")).toBe(true);
  // It plays already: nothing starts, stops or jumps
  expect(asked).toEqual([]);
  expect(sessions.at(-1).playing).toBe(true);
});
