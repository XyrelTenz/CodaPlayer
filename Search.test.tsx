import { expect, open, test } from "nsh/test";

const song = (n: number, title: string, duration: number, explicit = false) => ({
  id: `yt-song${n}`,
  source: "youtube",
  sourceId: `song${n}`,
  title,
  artist: "Chase Atlantic",
  album: "Paradise - EP",
  duration,
  genre: "Music",
  moods: ["Chill"],
  plays: 0,
  artVariant: "nightRoad",
  accentColors: ["#a78bfa", "#1e1b4b", "#22183a"],
  explicit,
});

const artist = {
  kind: "artist",
  id: "UCchase",
  title: "Chase Atlantic",
  label: "Artist",
  subtitle: "22.1M monthly audience",
};
const album = {
  kind: "album",
  id: "MPREb_paradise",
  title: "Paradise - EP",
  label: "EP",
  subtitle: "Chase Atlantic · 2016",
};

const none = { songs: [], videos: [], albums: [], artists: [], playlists: [] };
const pages: Record<string, object> = {
  [album.id]: {
    ...album,
    subtitle: "2016 · 2 songs · 7 minutes",
    artist,
    tracks: [song(1, "Paradise", 257, true), song(2, "Slide", 185)],
    shelves: [],
  },
  [artist.id]: {
    ...artist,
    subtitle: "2.98M subscribers · 22.1M monthly audience",
    description: "An Australian group.",
    tracks: [song(3, "Friends", 0)],
    shelves: [{ title: "Albums", items: [album] }],
  },
};

const openSearch = async (phone = false) => {
  const calls: string[] = [];
  const app = await open("./App.tsx", {
    width: phone ? 390 : 1280,
    height: 760,
    platform: phone ? "android" : "linux",
    colorScheme: "dark",
    modules: {
      "coda-native": {
        "MusicCatalog.search": (query: string, kind: string) => {
          calls.push(`${kind}: ${query}`);
          return JSON.stringify(
            kind === "all"
              ? {
                  ...none,
                  corrected: "chase atlantic",
                  top: artist,
                  songs: [song(1, "Paradise", 257, true)],
                  albums: [album],
                }
              : { ...none, albums: [album] },
          );
        },
        "MusicCatalog.page": (id: string) => (pages[id] ? JSON.stringify(pages[id]) : null),
      },
    },
  });
  if (phone) await app.press("id:tab-search");
  else {
    await app.press("id:sidebar-toggle");
    await app.press("id:nav-search");
  }
  await app.type("id:search-input", "chase anlantic");
  await app.waitFor("id:search-top");
  return { app, calls };
};

test("search shows every kind of result, songs with their lengths", async () => {
  const { app, calls } = await openSearch();
  expect(calls.length).toBe(1);
  expect(app.texts()).toContain("chase atlantic");
  expect(app.texts()).toContain("22.1M monthly audience");
  expect(app.texts()).toContain("Chase Atlantic · Paradise - EP");
  expect(app.texts()).toContain("4:17");
  expect(app.texts()).toContain("EP · Chase Atlantic · 2016");

  await app.press("id:search-kind-albums");
  await app.waitFor("id:search-top", { state: "gone" });
  expect(calls[1]).toBe("albums: chase anlantic");
  expect(app.shows(`id:media-albums/${album.id}`)).toBe(true);
});

test("an album opens its page and plays only when asked to", async () => {
  const { app } = await openSearch();
  await app.press(`id:media-albums/${album.id}`);
  await app.waitFor("id:page-play");
  expect(app.shows("id:mini-player")).toBe(false);
  expect(app.texts()).toContain("2016 · 2 songs · 7 minutes");
  expect(app.texts()).toContain("3:05");

  await app.press("id:page-artist");
  await app.waitFor("An Australian group.");
  expect(app.texts()).toContain("Latest release");

  await app.press("id:page-back");
  await app.press("id:page-play");
  expect(app.shows("id:mini-player")).toBe(true);

  await app.press("id:page-back");
  expect(app.shows("id:media-page")).toBe(false);
  expect(app.shows("id:search-top")).toBe(true);
});

test("an album page on a phone has the edges of everything else", async () => {
  const { app } = await openSearch(true);
  await app.press(`id:media-albums/${album.id}`);
  await app.waitFor("id:page-play");
  await app.wait(500);
  const edge = app.layout("id:tab-bar")!.x;
  expect(app.layout("id:page-back")!.x).toBe(edge);
  expect(app.layout("id:page-play")!.x).toBe(edge);
  expect(app.layout("id:page-back")!.y).toBe(edge);
});

test("a page that cannot be loaded says so and offers another try", async () => {
  const saved = pages[artist.id];
  delete pages[artist.id];
  const { app } = await openSearch();
  await app.press("id:search-top");
  await app.waitFor("This page didn't load");
  pages[artist.id] = saved;
  await app.press("Try again");
  await app.waitFor("An Australian group.");
  await app.press("id:nav-home");
  expect(app.shows("id:media-page")).toBe(false);
});

test("search says so when the music catalog turns requests down", async () => {
  const app = await open("./App.tsx", {
    width: 1280,
    height: 760,
    platform: "linux",
    colorScheme: "dark",
    modules: {
      "coda-native": {
        "MusicCatalog.search": () => JSON.stringify({ ...none, songs: [song(1, "Paradise", 257)] }),
        "MusicCatalog.resting": () => true,
      },
    },
  });
  await app.press("id:sidebar-toggle");
  await app.press("id:nav-search");
  await app.type("id:search-input", "chase atlantic");
  await app.waitFor("YouTube Music isn't answering right now. Try again in a few minutes.");
  expect(app.texts()).toContain("4:17");
});
