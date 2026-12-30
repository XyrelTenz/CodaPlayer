import { expect, open, test } from "nsh/test";
import { PLAYED } from "./src/testing/history";

test("renders restored OLED Home screen with hero carousel and shelves", async () => {
  const app = await open("./App.tsx", {
    storage: PLAYED,
    width: 1280,
    height: 760,
    platform: "linux",
    colorScheme: "dark",
  });

  expect(app.shows("id:home-screen")).toBe(true);
  expect(app.shows("id:mini-player")).toBe(false);
  expect(app.shows("id:sidebar-toggle")).toBe(true);
  expect(app.texts()).toContain("Hello, You");
  expect(app.texts()).toContain("Continue Far Away");
  expect(app.texts()).toContain("Recently played");
  expect(app.texts()).not.toContain("Most played");

  await app.press("id:hero-dot-1");
  expect(app.texts()).toContain("Continue Waste Of Time");

  await app.press("id:card-recent-far-away");
  expect(app.shows("id:mini-player")).toBe(true);
});

test("expands and collapses sidebar rail and navigates Library, Search, and Folders", async () => {
  const app = await open("./App.tsx", {
    storage: PLAYED,
    width: 1280,
    height: 760,
    platform: "linux",
    colorScheme: "dark",
  });

  await app.press("id:sidebar-toggle");
  await app.waitFor("id:sidebar-rail");
  expect(app.layout("id:sidebar-rail")!.width).toBe(60);

  await app.press("id:nav-library");
  expect(app.shows("id:library-screen")).toBe(true);
  expect(app.texts()).toContain("YOUR LISTENING so far");
  expect(app.texts()).toContain("6 songs");

  await app.press("id:nav-search");
  expect(app.shows("id:search-screen")).toBe(true);
  expect(app.texts()).toContain("Moods & moments");
  await app.type("id:search-input", "Darkside");
  expect(app.texts()).toContain("Alan Walker · Au/Ra · Different World");

  await app.press("id:nav-folders");
  expect(app.shows("id:folders-screen")).toBe(true);

  await app.press("id:sidebar-collapse");
  await app.waitFor("id:sidebar-rail", { state: "gone" });
  expect(app.shows("id:sidebar-rail")).toBe(false);
});

test("morphs top-center pill into Now Playing, Lyrics, Queue, and More menu", async () => {
  const app = await open("./App.tsx", {
    storage: PLAYED,
    width: 1280,
    height: 760,
    platform: "linux",
    colorScheme: "dark",
  });

  await app.press("id:card-recent-far-away");
  await app.press("id:mini-player-open");
  await app.waitFor("id:now-playing-view");
  await app.wait(650);
  expect(app.shows("id:np-flower")).toBe(true);
  await app.wait(1050);

  const np = app.layout("id:now-playing-view");
  expect(np!.width).toBe(1280);
  expect(np!.height).toBe(760);
  expect(app.viewStyle("id:now-playing-view")?.effectiveOpacity).toBeGreaterThan(0.95);
  expect(app.shows("id:lyrics-empty")).toBe(true);
  expect(app.texts()).toContain("Pick a song to see its lyrics here.");

  await app.press("id:np-queue-btn");
  expect(app.shows("id:queue-pane")).toBe(true);
  expect(app.texts()).toContain("Jenny");

  await app.press("id:np-more-btn");
  expect(app.shows("id:more-popup-menu")).toBe(true);
  await app.press("id:more-youtube-toggle");
  expect(app.texts()).toContain("On");

  await app.press("id:np-close");
  await app.waitFor("id:now-playing-view", { state: "gone" });
  expect(app.shows("id:now-playing-view")).toBe(false);

  await app.press("id:card-recent-waste-of-time");
  await app.press("id:mini-lyrics");
  await app.waitFor("id:now-playing-view");
  await app.wait(1700);
  expect(app.shows("id:lyrics-list")).toBe(true);
  expect(app.shows("Late night static humming down the wire")).toBe(true);
});

test("opens two-pane Settings modal and selects Audio Lab EQ preset", async () => {
  const app = await open("./App.tsx", {
    storage: PLAYED,
    width: 1280,
    height: 760,
    platform: "linux",
    colorScheme: "dark",
  });

  await app.press("id:sidebar-toggle");
  await app.waitFor("id:nav-settings");
  await app.press("id:nav-settings");
  expect(app.shows("id:settings-modal")).toBe(true);
  expect(app.texts()).toContain("Audio Lab");
  expect(app.texts()).toContain("Equalizer");

  await app.press("id:audio-lab-eq");
  expect(app.texts()).toContain("Bass Boost");
  await app.press("Bass Boost");
  await app.press("Back to Audio Lab");
  expect(app.texts()).toContain("Bass Boost");

  await app.press("id:settings-close");
  await app.waitFor("id:settings-modal", { state: "gone" });
  expect(app.shows("id:settings-modal")).toBe(false);
});

test("adapts cleanly across compact (480px) and tablet (760px) viewports", async () => {
  const compact = await open("./App.tsx", {
    storage: PLAYED,
    width: 480,
    height: 800,
    platform: "linux",
    colorScheme: "dark",
  });

  await compact.press("id:card-recent-far-away");
  const cMini = compact.layout("id:mini-player");
  expect(cMini!.y).toBeGreaterThan(600);
  expect(cMini!.y + cMini!.height).toBeLessThan(800);
  // Beside the open sidebar, not under it
  await compact.press("id:sidebar-toggle");
  await compact.wait(700);
  const rail = compact.layout("id:sidebar-rail")!;
  expect(cMini!.x).toBeGreaterThanOrEqual(rail.x + rail.width);

  await compact.press("label:Settings");
  await compact.wait(600);
  const nav = compact.layout("id:settings-nav-playback")!;
  expect(nav.y).toBe(compact.layout("id:settings-nav-audio-lab")!.y);
  await compact.press("id:settings-close");
  await compact.waitFor("id:settings-modal", { state: "gone" });

  await compact.press("label:Library");
  await compact.wait(700);
  expect(compact.layout("id:library-stats-card")!.width).toBeLessThanOrEqual(480);

  await compact.press("id:mini-player-open");
  await compact.waitFor("id:now-playing-view");
  await compact.wait(1700);
  expect(compact.layout("id:now-playing-view")!.width).toBe(480);
  await compact.press("id:np-bar-btn");
  await compact.wait(400);
  await compact.press("id:np-more-btn");
  const cMore = compact.layout("id:more-popup-menu");
  expect(cMore!.x).toBeGreaterThanOrEqual(0);
  expect(cMore!.x + cMore!.width).toBeLessThanOrEqual(480);

  const tablet = await open("./App.tsx", {
    storage: PLAYED,
    width: 760,
    height: 900,
    platform: "linux",
    colorScheme: "dark",
  });
  await tablet.press("id:card-recent-far-away");
  const tMini = tablet.layout("id:mini-player");
  const tWc = tablet.layout("id:window-controls");
  expect(tMini!.y).toBeLessThan(60);
  expect(tMini!.x + tMini!.width).toBeLessThan(tWc!.x);
  expect(tMini!.x).toBeGreaterThan(80);
});

test("adding a folder brings in the songs in it and in the folders within", async () => {
  const folders: Record<string, string[]> = {
    "/music/Coda": [".hidden.mp3", "Live #1", "cover.jpg", "Nickelback - Far Away.mp3"],
    "/music/Coda/Live #1": ["Encore.flac"],
  };
  const app = await open("./App.tsx", {
    storage: PLAYED,
    width: 1280,
    height: 760,
    platform: "linux",
    colorScheme: "dark",
    modules: {
      "nsh/desktop": { "FileDialog.openFolder": () => "/music/Coda" },
      "fs/promises": {
        readdir: (path: string) => {
          if (!folders[path]) throw new Error("ENOTDIR");
          return folders[path];
        },
        stat: () => ({ size: 1000 }),
      },
    },
  });
  await app.press("id:sidebar-toggle");
  await app.waitFor("id:sidebar-rail");
  await app.press("id:nav-folders");
  await app.press("id:add-folder-btn");
  await app.waitUntil(() => app.texts().includes("Imported 2 local tracks"));
  expect(app.texts()).toContain("Encore");
  expect(app.texts()).not.toContain("cover");
});

test("a new install shows no history, and what is played makes one", async () => {
  const app = await open("./App.tsx", {
    width: 1280,
    height: 760,
    platform: "linux",
    colorScheme: "dark",
  });
  expect(app.texts()).toContain("Start with Far Away");
  expect(app.texts()).toContain("Songs to try");
  for (const title of ["Recently played", "Most played"]) expect(app.texts()).not.toContain(title);

  await app.press("id:sidebar-toggle");
  await app.waitFor("id:sidebar-rail");
  await app.press("id:nav-library");
  expect(app.texts()).toContain("Nothing played yet");
  expect(app.texts()).toContain("0");
  expect(app.texts().join(" ")).not.toMatch(/Most played|plays: [1-9]/);
  await app.press("id:nav-search");
  expect(app.texts()).not.toContain("darkside");

  await app.press("id:nav-home");
  await app.press("id:hero-play-btn");
  await app.waitUntil(() => app.texts().includes("Recently played"));
  expect(app.texts()).toContain("Most played");
  expect(app.shows("id:card-recent-far-away")).toBe(true);
  expect(app.shows("id:card-recent-stay")).toBe(false);
  expect(app.texts()).toContain("Nickelback · 1 play");
});

test("the made-up history of earlier versions goes, and what was really played stays", async () => {
  const app = await open("./App.tsx", {
    width: 1280,
    height: 760,
    platform: "linux",
    colorScheme: "dark",
    storage: {
      "codaplayer.library.v1": JSON.stringify({
        likedIds: ["stay"],
        searchHistory: ["paramore", "tonight", "darkside", "remisicing"],
        totalPlays: 66,
        totalListenedSeconds: 3 * 3600 + 35 * 60,
        recentPlayedIds: ["dive", "stay", "far-away", "waste-of-time", "the-only-exception"],
      }),
    },
  });
  expect(app.shows("id:card-recent-dive")).toBe(true);
  expect(app.shows("id:card-recent-stay")).toBe(true);
  expect(app.shows("id:card-recent-far-away")).toBe(false);
  await app.press("id:sidebar-toggle");
  await app.waitFor("id:sidebar-rail");
  await app.press("id:nav-library");
  expect(app.texts()).toContain("2");
  expect(app.texts()).toContain("2m");
  await app.press("id:nav-search");
  expect(app.texts()).toContain("paramore");
  expect(app.texts()).not.toContain("darkside");
});
