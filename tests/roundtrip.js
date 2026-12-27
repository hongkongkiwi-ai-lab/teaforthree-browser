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
export async function roundtrip(mint) {
  let { ctx, panel } = await launch();
  try {
    panel.setDefaultTimeout(12500);
    await panel.fill("#link", url);
    await panel.click("#connect button");
    await panel.waitForSelector("#empty");
    if (!(await panel.isVisible("#provider")))
      await panel.click("#model summary");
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
    await panel.setInputFiles("#file", "extension/icon128.png");
    await panel.waitForSelector("dialog[open] canvas");
    await panel.click("#ok");
    await panel.waitForSelector(".chip:nth-child(2)");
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
    const partial = await panel.waitForSelector(".answer.streaming", {
      timeout: 6000,
    });
    await panel.waitForFunction(
      () =>
        document.querySelector(".answer.streaming")?.textContent ===
        "Synthetic ans",
    );
    assert.equal(await partial.evaluate((n) => n.isConnected), true);
    await panel.reload();
    await panel.waitForFunction(
      () =>
        document.querySelector(".answer.streaming")?.textContent ===
        "Synthetic ans",
      null,
      { timeout: 5000 },
    );
    console.log("Pass: reloaded an in-progress reply.");
    await panel.waitForSelector("#send");
    assert.match(
      await panel.locator(".assistant").last().innerText(),
      /Synthetic answer/,
    );
    console.log("Pass: partial T3 deltas updated in place.");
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
    const original = await panel.inputValue("#thread");
    await panel.locator(".reply-actions summary").last().click();
    await panel.locator(".assistant button:text-is('Branch')").last().click();
    await panel.getByText(/Include archived evidence/).click();
    const evidence = panel.locator("#detail input[type=checkbox]");
    assert.equal(await evidence.count(), 3);
    await evidence.first().check();
    await evidence.nth(1).check();
    await panel.click("#ok");
    await panel.waitForSelector(".chip:nth-child(2)");
    await panel.click("#send");
    await panel.getByText(/Archived T3 image/).waitFor();
    await panel.click("#ok");
    await panel.waitForSelector(".assistant");
    await panel.waitForSelector("#send");
    assert.match(await panel.innerText(".assistant"), /Synthetic answer/);
    await panel.selectOption("#thread", original);
    await panel.waitForSelector(".assistant");
    console.log(
      "Pass: archived image reference and read-only page excerpt in supervised branch.",
    );
    await panel.fill("#ask", "Synthetic scheduled prompt");
    await panel.click("#more");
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
    await panel.click("#more");
    await panel.click("#schedule");
    assert.match(await panel.innerText(".job"), /Submitted to T3/);
    await panel.click("#cancel");
    await panel.click("#more");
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
    await panel.waitForSelector("#send");
    await panel.selectOption("#route", "widget");
    await panel.fill("#ask", "Compare plans");
    await panel.click("#send");
    await panel.waitForSelector(".comparison");
    await panel.reload();
    await panel.waitForSelector(".comparison");
    assert.equal(await panel.innerText(".compare-detail strong"), "Basic");
    assert.equal(
      await panel.locator(".user").last().innerText(),
      "Compare plans",
    );
    await panel.click('.compare-detail button:has-text("Shortlist")');
    await panel.click('.shortlist button:has-text("Draft shortlist")');
    const panelUrl = panel.url();
    await panel.close();
    panel = await ctx.newPage();
    panel.setDefaultTimeout(12500);
    await panel.goto(panelUrl);
    await panel.waitForSelector(".shortlist strong");
    assert.match(await panel.inputValue("#ask"), /Plan: Basic/);
    assert.equal(await panel.inputValue("#thread"), scheduled);
    assert.equal(await panel.inputValue("#route"), "chat");
    await panel.click("#send");
    await panel.waitForSelector(
      '.assistant:has-text("Received shortlist in T3.")',
    );
    assert.equal(await panel.inputValue("#thread"), scheduled);
    console.log(
      "Pass: restored shortlist and draft sent back to original T3 thread.",
    );
    await panel.locator(".reply-actions summary").last().click();
    await panel.locator(".assistant button:text-is('Branch')").last().click();
    const branch = panel.getByLabel("New conversation draft");
    assert.match(await branch.inputValue(), /Compare plans/);
    assert.match(await branch.inputValue(), /Received shortlist/);
    await panel.click("#ok");
    await panel.waitForFunction(
      (id) =>
        document.querySelector("#thread").value !== id &&
        document.querySelector("#ask").value.includes("Received shortlist"),
      scheduled,
    );
    await panel.click("#more");
    await panel.click("#library");
    await panel
      .locator(".work-row button")
      .filter({ hasText: "Related ·" })
      .first()
      .click();
    await panel.waitForFunction(
      (id) => document.querySelector("#thread").value === id,
      scheduled,
    );
    console.log(
      "Pass: supervised branch inherits available text and links to the original.",
    );
    await panel.waitForSelector("#send");
    await panel.click("#more");
    await panel.click("#workspace");
    const desk = panel.locator("#workspacePanel");
    await desk
      .getByPlaceholder("Board Markdown")
      .fill("- [ ] Verify offer\n- [ ] Review role");
    await desk.getByText("Preview", { exact: true }).click();
    await desk.getByRole("checkbox").first().check();
    await desk.getByText("Transfer between devices").click();
    await desk.getByText("Draft checkpoint in conversation").click();
    await panel.click("#send");
    await panel.getByText("Resume board", { exact: true }).waitFor();
    await panel.waitForSelector("#send");
    mint();
    const fresh = readFileSync(process.env.SIDECAR_MOCK_PAIR, "utf8").match(
      /Pairing URL: (\S+)/,
    )[1];
    assert.ok(fresh.startsWith(process.env.SIDECAR_MOCK_ORIGIN + "/pair#"));
    const second = await launch();
    try {
      const client = second.panel;
      client.setDefaultTimeout(12000);
      await client.fill("#link", fresh);
      await client.click("#connect button");
      await client.waitForSelector("#empty");
      await client.selectOption("#thread", scheduled);
      await client.getByText("Resume board", { exact: true }).click();
      await client.getByText("Load local copy", { exact: true }).click();
      const boxes = client.locator("#workspacePanel input[type=checkbox]");
      await boxes.first().waitFor();
      assert.equal(await boxes.first().isChecked(), true);
      assert.equal(await boxes.last().isChecked(), false);
      console.log(
        "Pass: a second independently paired browser profile restored checkpoint text and choices from T3.",
      );
    } finally {
      await second.ctx.close();
    }
    const { createServer } = await import("node:http");
    const fixture = createServer((req, res) =>
      res.end("<!doctype html><title>Local report</title><p>Task sample</p>"),
    );
    try {
      await new Promise((resolve) => fixture.listen(0, "127.0.0.1", resolve));
      const tab = await ctx.newPage();
      await tab.goto("http://127.0.0.1:" + fixture.address().port + "/");
      await tab.bringToFront();
      await panel.selectOption("#thread", "");
      if (!(await panel.isVisible("#provider")))
        await panel.click("#model summary");
      await panel.fill("#provider", "codex");
      await panel.fill("#slug", "gpt-5.4");
      await panel.fill("#ask", "@browser Review the report");
      await panel.click("#send");
      await panel
        .getByRole("button", { name: "Review plan", exact: true })
        .click();
      await panel
        .getByRole("button", { name: "Approve plan", exact: true })
        .click();
      await panel.waitForSelector('#tasks:has-text("Synthetic answer")', {
        timeout: 30000,
      });
      console.log(
        "Pass: agent in service worker completed against isolated T3.",
      );
    } finally {
      fixture.close();
    }
    console.log(
      "Real T3 test instance: two replies from fixture provider, conversation restored.",
    );
  } catch (e) {
    console.error((await panel.innerText("body")).slice(-580));
    throw e;
  } finally {
    await ctx.close();
  }
}
