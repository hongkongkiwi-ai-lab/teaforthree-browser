import { compose } from "../extension/context.js";
import { launch } from "./live.js";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
// Only for the isolated local T3 test instance with the synthetic provider.
const url = readFileSync(process.env.SIDECAR_MOCK_PAIR, "utf8").match(
  /Pairing URL: (\S+)/,
)[1];
assert.match(process.env.SIDECAR_MOCK_ORIGIN, /^http:\/\/127\.0\.0\.1:\d+$/);
assert(url.startsWith(process.env.SIDECAR_MOCK_ORIGIN + "/pair#"));
const { ctx, panel } = await launch();
try {
  panel.setDefaultTimeout(12500);
  await panel.fill("#link", url);
  await panel.click("#connect button");
  await panel.waitForSelector("#empty");
  await panel.fill("#provider", "codex");
  await panel.fill("#slug", "gpt-5.4");
  await panel.setInputFiles("#file", "extension/icon128.png");
  const canvas = panel.locator("dialog[open] canvas");
  const bounds = await canvas.boundingBox();
  await panel.mouse.move(bounds.x + 1, bounds.y + 1);
  await panel.mouse.down();
  await panel.mouse.move(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2,
  );
  await panel.mouse.up();
  await panel.getByRole("button", { name: "Mask selection" }).click();
  assert.deepEqual(
    await canvas.evaluate((c) =>
      Array.from(c.getContext("2d").getImageData(16, 16, 1, 1).data),
    ),
    [21, 21, 21, 255],
  );
  await panel.click("#ok");
  await panel.waitForSelector(".chip");
  await panel.fill(
    "#ask",
    compose("Synthetic question", [
      {
        title: "Synthetic page",
        url: "https://example.com/",
        text: "Archived extract",
        selection: false,
        truncated: false,
        controls: [],
      },
    ]),
  );
  await panel.click("#send");
  await panel.click("#ok");
  await panel.waitForSelector(".assistant");
  assert.match(await panel.innerText(".assistant"), /Synthetic answer/);
  await panel.waitForSelector("#send");
  await panel.fill("#ask", "Synthetic follow-up");
  await panel.click("#send");
  await panel.waitForFunction(
    () => document.querySelectorAll(".assistant").length === 2,
  );
  await panel.reload();
  await panel.waitForFunction(
    () => document.querySelectorAll(".assistant").length === 2,
  );
  await panel.click('.assistant button:has-text("Synthetic page")');
  assert.match(await panel.innerText("#detail"), /Archived extract/);
  await panel.click("#cancel");
  await panel.fill("#ask", "Synthetic scheduled prompt");
  await panel.click("#schedule");
  await panel.click("#ok");
  await panel.waitForFunction(() =>
    document.querySelector("#status").textContent.includes("Scheduled for"),
  );
  const sw = ctx.serviceWorkers()[0];
  await sw.evaluate(async () => {
    const [key, job] = Object.entries(
      await chrome.storage.session.get(null),
    ).find(([k]) => k.startsWith("tea-job:"));
    if (!(await chrome.alarms.get(key))) throw Error("Missing alarm");
    await chrome.storage.session.set({
      [key]: { ...job, when: Date.now() - 1 },
    });
    await chrome.alarms.create(key, { when: Date.now() + 100 });
  });

  for (let i = 0; i < 60; i++) {
    const status = await sw.evaluate(
      async () =>
        Object.entries(await chrome.storage.session.get(null)).find(([k]) =>
          k.startsWith("tea-job:"),
        )[1].status,
    );
    if (status === "Submitted to T3") break;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  await panel.click("#schedule");
  assert.match(await panel.innerText(".job"), /Submitted to T3/);
  await panel.click("#cancel");
  await panel.click("#refresh");
  await panel.waitForFunction(() =>
    Array.from(document.querySelector("#thread").options).some((o) =>
      o.text.includes("Synthetic scheduled prompt"),
    ),
  );
  const scheduled = await panel
    .locator("#thread option")
    .filter({ hasText: "Synthetic scheduled prompt" })
    .getAttribute("value");
  await panel.selectOption("#thread", scheduled);
  await panel.waitForSelector(".assistant");
  assert.equal(await panel.innerText(".user"), "Synthetic scheduled prompt");
  console.log(
    "Pass: archived source mapping and alarm-triggered text-only turn in a separate thread.",
  );
  console.log(
    "Real T3 test instance: two replies from fixture provider, conversation restored.",
  );
} catch (e) {
  console.error((await panel.innerText("body")).slice(-580));
  throw e;
} finally {
  await ctx.close();
}
