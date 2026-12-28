import { expect, open, test } from "nsh/test";

const desktop = { width: 1280, height: 760, platform: "linux", colorScheme: "dark" } as const;

test("closing the window keeps the app in the tray, and launching it again brings it back", async () => {
  const app = await open("./App.tsx", desktop);

  await app.window("main").pressClose();
  expect(app.quit()).toBe(false);
  expect(app.windowIds()).toContain("main");
  expect(app.window("main").state()?.visible).toBe(false);

  await app.reopen();
  expect(app.window("main").state()?.visible).toBe(true);
  expect(app.shows("id:home-screen")).toBe(true);
});

test("closing the window quits with “Minimize to tray” off", async () => {
  const app = await open("./App.tsx", {
    ...desktop,
    storage: { "codaplayer.settings.v1": JSON.stringify({ minimizeToTray: false }) },
  });

  await app.window("main").pressClose();
  expect(app.quit()).toBe(true);
});
