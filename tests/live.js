import { chromium } from "patchright";
import { resolve } from "node:path";
export async function launch({ fakeAudio = false, profile = "" } = {}) {
  const path = resolve(process.env.SIDECAR_TEST_EXTENSION || "extension");
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: "chromium",
    headless: true,
    args: [
      // The fixture keeps the target foregrounded while driving the sidebar in another tab.
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
      ...(fakeAudio
        ? [
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
            "--mute-audio",
          ]
        : []),
      "--disable-extensions-except=" + path,
      "--load-extension=" + path,
    ],
  });
  try {
    const sw =
      ctx.serviceWorkers()[0] ||
      (await ctx.waitForEvent("serviceworker", { timeout: 8000 }));
    const panel = await ctx.newPage();
    await panel.goto(
      "chrome-extension://" + new URL(sw.url()).host + "/panel.html",
    );
    return { ctx, panel };
  } catch (e) {
    await ctx.close();
    throw e;
  }
}
