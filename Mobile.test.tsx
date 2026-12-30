import { expect, open, test } from "nsh/test";
import { PLAYED } from "./src/testing/history";

const openOn = (platform: "android" | "linux", width: number, height: number) =>
  open("./App.tsx", { width, height, platform, colorScheme: "dark", storage: PLAYED });
const openPhone = (width = 390, height = 844) => openOn("android", width, height);

test("a phone has a tab bar of four in place of the sidebar", async () => {
  const app = await openPhone();
  expect(app.shows("id:sidebar-toggle")).toBe(false);
  for (const tab of ["home", "search", "library", "profile"]) {
    expect(app.shows(`id:tab-${tab}`)).toBe(true);
  }
  expect(app.shows("id:tab-settings")).toBe(false);

  await app.press("id:tab-search");
  expect(app.shows("id:search-screen")).toBe(true);
  await app.press("id:tab-library");
  await app.press("id:library-folders");
  expect(app.shows("id:folders-screen")).toBe(true);
  await app.press("id:tab-library");
  expect(app.shows("id:library-screen")).toBe(true);
});

test("a phone keeps its layout however wide, and a desktop its own however narrow", async () => {
  for (const [width, height] of [[390, 844], [844, 390], [1280, 800]]) {
    const phone = await openPhone(width, height);
    expect(phone.shows("id:tab-bar")).toBe(true);
    expect(phone.shows("id:sidebar-toggle")).toBe(false);
    expect(phone.shows("id:window-controls")).toBe(false);
  }
  for (const width of [420, 560, 719, 1280]) {
    const desktop = await openOn("linux", width, 640);
    expect(desktop.shows("id:tab-bar")).toBe(false);
    expect(desktop.shows("id:sidebar-toggle")).toBe(true);
    expect(desktop.shows("id:window-controls")).toBe(true);
  }
});

test("moods are two in a row on every phone", async () => {
  for (const width of [320, 360, 393, 430]) {
    const app = await openPhone(width);
    await app.press("id:tab-search");
    await app.wait(700);
    const card = (mood: string) => app.layout(`label:Filter by ${mood}`)!;
    expect(card("Commute").y).toBe(card("Chill").y);
    expect(card("Commute").x + card("Commute").width).toBeLessThanOrEqual(width - 16);
    expect(card("Energize").y).toBeGreaterThan(card("Chill").y);
  }
});

test("the profile is a screen, and the settings another behind it", async () => {
  const app = await openPhone();
  await app.press("id:tab-profile");
  await app.wait(700);
  expect(app.shows("id:profile-screen")).toBe(true);
  await app.press("id:profile-settings");
  await app.wait(500);
  const settings = app.layout("id:settings-modal")!;
  expect([settings.x, settings.y, settings.width, settings.height]).toEqual([0, 0, 390, 844]);
  await app.press("id:settings-nav-playback");
  await app.press("id:settings-back");
  await app.press("id:settings-nav-audio-lab");
  expect(app.texts()).toContain("Equalizer");
  await app.press("id:settings-back");
  await app.press("id:settings-close");
  await app.waitFor("id:settings-modal", { state: "gone" });
  expect(app.shows("id:profile-screen")).toBe(true);
});

test("a page is let go once another has taken its place", async () => {
  const app = await openPhone();
  await app.press("id:tab-search");
  await app.wait(700);
  const drawn = () => JSON.stringify(app.layoutTree());
  expect(drawn()).toContain("search-screen");
  await app.press("id:tab-library");
  await app.wait(900);
  expect(drawn()).toContain("library-screen");
  expect(drawn()).not.toContain("search-screen");
});

test("the search field in use takes the title's place, over what was looked for", async () => {
  const app = await openPhone();
  await app.press("id:tab-search");
  await app.wait(700);
  expect(app.shows("id:search-suggestions")).toBe(false);

  // The tab pressed again opens the field, as a press on it does
  await app.press("id:tab-search");
  await app.wait(700);
  expect(app.shows("id:search-suggestions")).toBe(true);
  expect(app.shows("id:search-back")).toBe(true);
  expect(app.texts()).toContain("Search history");

  await app.press("label:Edit tonight");
  await app.wait(300);
  expect(app.shows("id:search-suggestions")).toBe(false);
  expect(app.shows("id:search-results")).toBe(true);
  await app.press("id:search-clear");
  await app.wait(300);
  expect(app.shows("id:search-suggestions")).toBe(true);

  await app.press("id:search-back");
  await app.wait(700);
  expect(app.shows("id:search-suggestions")).toBe(false);
  expect(app.shows("id:search-back")).toBe(false);

  await app.press("label:Filter by Chill");
  await app.wait(700);
  expect(app.shows("id:search-results")).toBe(true);
  await app.press("id:search-back");
  await app.wait(700);
  expect(app.shows("id:search-results")).toBe(false);
});

test("a row that overflows is dragged with the mouse, without playing what is under it", async () => {
  const app = await openPhone();
  const before = app.layout("id:card-recent-waste-of-time")!.x;
  await app.drag("id:card-recent-waste-of-time", { x: -120 });
  await app.wait(600);
  expect(app.layout("id:card-recent-waste-of-time")!.x).toBeLessThan(before - 80);
  expect(app.shows("id:mini-player")).toBe(false);
});

test("the library's categories fit on a phone", async () => {
  const app = await openPhone();
  await app.press("id:tab-library");
  await app.wait(700);
  const last = app.layout("id:lib-tab-devices")!;
  expect(last.x + last.width).toBeLessThanOrEqual(390 - 16);
});

test("the mini player grows into the player and goes back into itself", async () => {
  const app = await openPhone();
  await app.press("id:card-recent-waste-of-time");
  await app.press("id:mini-player-open");
  await app.wait(900);
  expect(app.shows("id:now-playing-view")).toBe(true);
  expect(app.layout("id:np-cover")!.width).toBe(390);
  await app.press("id:np-close");
  await app.wait(900);
  expect(app.shows("id:now-playing-view")).toBe(false);
  const pill = app.layout("id:mini-player")!;
  const bar = app.layout("id:tab-bar")!;
  expect([pill.x, pill.width]).toEqual([bar.x, bar.width]);
});

test("nothing to read or press is under the status bar or the home handle", async () => {
  const area = { top: 52, bottom: 24 };
  const app = await open("./App.tsx", {
    storage: PLAYED,
    width: 390,
    height: 844,
    platform: "android",
    colorScheme: "dark",
    safeArea: area,
  });
  const top = async (id: string) => (await app.layout(`id:${id}`))!.y;
  const bottom = async (id: string) => {
    const box = (await app.layout(`id:${id}`))!;
    return box.y + box.height;
  };
  expect(await bottom("tab-bar")).toBeLessThanOrEqual(844 - area.bottom);
  await app.press("id:tab-search");
  expect(await top("search-profile")).toBeGreaterThanOrEqual(area.top);
  await app.press("id:tab-library");
  expect(await top("library-folders")).toBeGreaterThanOrEqual(area.top);
  await app.press("id:tab-profile");
  await app.press("id:profile-settings");
  await app.wait(500);
  expect(await top("settings-close")).toBeGreaterThanOrEqual(area.top);
  await app.press("id:settings-close");
  await app.wait(500);

  await app.press("id:tab-home");
  await app.press("id:card-recent-waste-of-time");
  await app.wait(400);
  expect(await bottom("mini-player")).toBeLessThan(await top("tab-bar"));
  await app.press("id:mini-player-open");
  await app.wait(1200);
  expect(await top("np-close")).toBeGreaterThanOrEqual(area.top);
});

test("the mini player opens pulled up, and stops the music pulled down", async () => {
  const app = await openPhone();
  await app.press("id:card-recent-waste-of-time");
  await app.wait(400);
  await app.drag("id:mini-player-open", { y: -300 });
  await app.wait(1200);
  expect(app.shows("id:now-playing-view")).toBe(true);
  await app.press("id:np-close");
  await app.wait(1200);
  expect(app.shows("id:mini-player")).toBe(true);

  await app.drag("id:mini-player-open", { y: 70 });
  await app.wait(900);
  expect(app.shows("id:mini-player")).toBe(false);
  expect(app.shows("id:now-playing-view")).toBe(false);
  await app.press("id:card-recent-waste-of-time");
  await app.wait(700);
  expect(app.shows("id:mini-player")).toBe(true);
});

test("the player closes when its line is pulled down far enough, or pressed", async () => {
  const app = await openPhone();
  await app.press("id:card-recent-waste-of-time");
  await app.press("id:mini-player-open");
  await app.wait(1500);
  const isOpen = () => app.shows("id:now-playing-view");
  await app.dragAndHold("id:np-close", { y: 24 });
  await app.wait(400);
  await app.drop();
  await app.wait(700);
  expect(isOpen()).toBe(true);

  await app.drag("id:np-close", { y: 320 });
  await app.wait(1500);
  expect(isOpen()).toBe(false);
  expect(app.shows("id:mini-player")).toBe(true);

  // With the cover showing, anywhere on it does as well
  await app.press("id:mini-player-open");
  await app.wait(1500);
  expect(isOpen()).toBe(true);
  await app.drag("id:np-pull-cover", { y: 320 });
  await app.wait(1500);
  expect(isOpen()).toBe(false);

  await app.press("id:mini-player-open");
  await app.wait(1500);
  await app.press("id:np-close");
  await app.wait(600);
  expect(isOpen()).toBe(false);
});
