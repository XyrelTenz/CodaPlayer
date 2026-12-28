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
  expect(app.shows("A new version is ready")).toBe(true);
  expect(app.shows("Faster search")).toBe(true);
  expect(app.shows("Gapless playback")).toBe(true);

  await app.press("id:update-later");
  await app.wait(400);
  expect(app.shows("A new version is ready")).toBe(false);
});

test("says nothing when up to date, offline, or the version was skipped", async () => {
  const current = await openApp({ checkForUpdate: () => null });
  expect(current.shows("A new version is ready")).toBe(false);

  const offline = await openApp({
    checkForUpdate: () => {
      throw new Error("offline");
    },
  });
  expect(offline.shows("A new version is ready")).toBe(false);

  const skipped = await openApp(
    { checkForUpdate: () => release },
    { "codaplayer.skipped-update.v1": "9.9.9" },
  );
  expect(skipped.shows("A new version is ready")).toBe(false);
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

  await app.press("What's new");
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
  expect(app.shows("A new version is ready")).toBe(true);
  await app.press("id:update-later");
  await app.wait(400);
  expect(app.shows("Version 9.9.9 is ready")).toBe(true);
});
