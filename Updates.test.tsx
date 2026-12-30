import { expect, open, test } from "nsh/test";

const release = {
  version: "9.9.9",
  notes: "## New\n- **Faster** search\n- Gapless playback",
  url: "https://example.com/CodaPlayer.tar.gz",
  canInstall: true,
  shell: false,
};

type Updater = Record<string, (...args: any[]) => unknown>;

const openApp = (updater: Updater, storage?: Record<string, string>) =>
  open("./App.tsx", {
    width: 1280,
    height: 760,
    platform: "linux",
    colorScheme: "dark",
    storage,
    modules: { "nsh/updater": updater },
  });

test("announces a new version with its notes, and stays closed after Later", async () => {
  const app = await openApp({ checkForUpdate: () => release });
  expect(app.shows("Update available")).toBe(true);
  expect(app.shows("Faster search")).toBe(true);
  expect(app.shows("Gapless playback")).toBe(true);

  await app.press("id:update-later");
  await app.wait(400);
  expect(app.shows("Update available")).toBe(false);
});

test("says nothing when up to date, offline, or the version was skipped", async () => {
  const current = await openApp({ checkForUpdate: () => null });
  expect(current.shows("Update available")).toBe(false);

  const offline = await openApp({
    checkForUpdate: () => {
      throw new Error("offline");
    },
  });
  expect(offline.shows("Update available")).toBe(false);

  const skipped = await openApp(
    { checkForUpdate: () => release },
    { "codaplayer.skipped-update.v1": "9.9.9" },
  );
  expect(skipped.shows("Update available")).toBe(false);
});

test("offers a version put off again after a day", async () => {
  const putOff = (hours: number) => ({
    "codaplayer.snoozed-update.v1": JSON.stringify({
      version: "9.9.9",
      until: Date.now() + hours * 60 * 60 * 1000,
    }),
  });
  const today = await openApp({ checkForUpdate: () => release }, putOff(3));
  expect(today.shows("Update available")).toBe(false);
  const tomorrow = await openApp({ checkForUpdate: () => release }, putOff(-1));
  expect(tomorrow.shows("Update available")).toBe(true);
});

test("downloads and installs the update, and offers to retry when that fails", async () => {
  let installed = 0;
  let online = false;
  const app = await openApp({
    checkForUpdate: () => release,
    downloadUpdate: () => {
      if (!online) throw new Error("offline");
    },
    installAndRestart: () => {
      installed += 1;
    },
  });

  await app.press("id:update-install");
  expect(app.shows("id:update-error")).toBe(true);
  expect(installed).toBe(0);

  online = true;
  await app.press("Try again");
  expect(installed).toBe(1);
  expect(app.shows("id:update-progress")).toBe(true);
  await app.keyboard.press("escape");
  expect(app.shows("id:update-progress")).toBe(true);
});

test("sends package manager installs to the release page instead of installing", async () => {
  const app = await openApp({ checkForUpdate: () => ({ ...release, canInstall: false }) });
  expect(app.texts().some((t) => t.includes("with yay or paru"))).toBe(true);

  await app.press("id:update-web");
  expect(app.openedUrls()).toEqual([
    "https://github.com/XyrelTenz/CodaPlayer/releases/tag/v9.9.9",
  ]);
});

test("About checks for updates when asked, and offers a skipped version again", async () => {
  let answer: () => unknown = () => null;
  const app = await openApp(
    { checkForUpdate: () => answer() },
    { "codaplayer.skipped-update.v1": "9.9.9" },
  );
  await app.keyboard.press("ctrl+,");
  await app.press("id:settings-nav-about");
  expect(app.shows("id:about-version")).toBe(true);

  await app.press("id:about-check");
  expect(app.shows("You're up to date")).toBe(true);

  answer = () => {
    throw new Error("offline");
  };
  await app.press("id:about-check");
  expect(app.shows("Couldn't check for updates")).toBe(true);

  answer = () => release;
  await app.press("id:about-check");
  expect(app.shows("Update available")).toBe(true);
  await app.press("id:update-later");
  await app.wait(400);
  expect(app.shows("Version 9.9.9 is ready")).toBe(true);
});

const openPhone = (updater: Updater) =>
  open("./App.tsx", {
    width: 390,
    height: 844,
    platform: "android",
    colorScheme: "dark",
    modules: { "nsh/updater": updater },
  });

test("an Android phone installs the new version from within the app", async () => {
  let allowed = false;
  let downloads = 0;
  let installs = 0;
  const app = await openPhone({
    checkForUpdate: () => release,
    downloadUpdate: () => void ++downloads,
    installAndRestart: () => {
      if (allowed) return void ++installs;
      throw new Error("ERR_NSH_UPDATE_PERMISSION_REQUIRED"); // a stand-in's `code` is lost
    },
  });
  await app.wait(600);
  expect(app.shows("id:update-download")).toBe(false);
  await app.press("id:update-install");
  await app.wait(300);
  expect(app.texts().join(" ")).toContain("Android has to allow CodaPlayer");

  allowed = true;
  await app.press("Try again");
  await app.wait(300);
  expect([downloads, installs]).toEqual([2, 1]);
  // Android asks now, and the user may say no
  expect(app.shows("Install now")).toBe(true);
  expect(app.openedUrls()).toEqual([]);
});

test("the browser is there for a phone that cannot install the update itself", async () => {
  const app = await openPhone({ checkForUpdate: () => ({ ...release, canInstall: false }) });
  await app.wait(600);
  expect(app.shows("id:update-install")).toBe(false);
  expect(app.texts().some((t) => t.includes("yay"))).toBe(false);
  await app.press("id:update-download");
  expect(app.openedUrls()).toEqual([release.url]);

  const failing = await openPhone({
    checkForUpdate: () => release,
    downloadUpdate: () => {
      throw new Error("offline");
    },
  });
  await failing.wait(600);
  await failing.press("id:update-install");
  await failing.wait(300);
  expect(failing.shows("id:update-install")).toBe(true);
  await failing.press("id:update-download");
  expect(failing.openedUrls()).toEqual([release.url]);
});

test("on a phone it is a sheet that is pulled down to close it", async () => {
  const app = await open("./App.tsx", {
    width: 390,
    height: 844,
    platform: "android",
    colorScheme: "dark",
    modules: { "nsh/updater": { checkForUpdate: () => release } },
  });
  await app.wait(600);
  expect(app.shows("id:update-sheet")).toBe(true);
  await app.drag("id:sheet-head", { y: 30 });
  await app.wait(500);
  expect(app.shows("id:update-sheet")).toBe(true);
  await app.drag("id:sheet-head", { y: 220 });
  await app.wait(600);
  expect(app.shows("id:update-sheet")).toBe(false);
});
