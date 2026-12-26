// Exercise the actual extension against locally fulfilled pages only.
// These two test grants stand in for manually clicking the toolbar button.
import { launch } from "./live.js";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const dir = mkdtempSync(join(tmpdir(), "tea-local-"));
let ctx;
try {
  cpSync(process.env.SIDECAR_TEST_EXTENSION || "extension", dir, {
    recursive: true,
  });
  const path = join(dir, "manifest.json"),
    manifest = JSON.parse(readFileSync(path));
  manifest.host_permissions.push(
    "https://mail.google.com/*",
    "https://www.linkedin.com/*",
  );
  writeFileSync(path, JSON.stringify(manifest));
  process.env.SIDECAR_TEST_EXTENSION = dir;
  const browser = await launch();
  ctx = browser.ctx;
  const panel = browser.panel;
  panel.setDefaultTimeout(5000);
  await ctx.route("https://**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "mail.google.com")
      return route.fulfill({
        contentType: "text/html",
        body: '<main role="main"><h2 class="hP">Meeting tomorrow</h2><button aria-label="Not important" onclick="this.setAttribute(\'aria-label\',\'Important\')">Marker</button><button aria-label="Star">Star</button></main>',
      });
    if (url.hostname === "www.linkedin.com")
      return route.fulfill({
        contentType: "text/html",
        body: "<p>Marketing manager • London</p>",
      });
    return route.abort();
  });
  const mail = await ctx.newPage();
  await mail.goto("https://mail.google.com/mail/u/0/#inbox/abc");
  await mail.bringToFront();
  const mark = panel
    .locator("#quickTasks")
    .getByText("Mark this email as important");
  await panel.fill("#localTask input", "Can you mark and mail as important?");
  await panel.click("#localTask button");
  await panel.waitForSelector("#detail:has-text('Meeting tomorrow')");
  await panel.click("#cancel");
  assert.equal(
    await mail.locator("button").first().getAttribute("aria-label"),
    "Not important",
  );
  await mark.click();
  await panel.waitForSelector("dialog[open]");
  await mail.locator("h2").evaluate((e) => (e.innerText = "Different email"));
  await panel.click("#ok");
  await panel.waitForSelector("#error:has-text('changed')");
  assert.equal(
    await mail.locator("button").first().getAttribute("aria-label"),
    "Not important",
  );
  await mark.click();
  await panel.click("#ok");
  await panel.waitForSelector("#guide:has-text('now shows')");
  assert.equal(
    await mail.locator("button").first().getAttribute("aria-label"),
    "Important",
  );
  await mark.click();
  await panel.waitForSelector("#guide:has-text('shows this conversation')");
  assert.equal(await panel.isVisible("dialog"), false);
  await panel.locator("#quickTasks").getByText("Find jobs on LinkedIn").click();
  await panel.getByPlaceholder("Role or keywords").fill("Marketing manager");
  await panel.getByPlaceholder("Location", { exact: true }).fill("London");
  const created = ctx.waitForEvent("page");
  await panel.click("#ok");
  const results = await created;
  await results.waitForSelector("p");
  assert.equal(new URL(results.url()).searchParams.get("location"), "London");
  console.log(
    "Pass: Gmail cancellation, changed subject, confirmation, verification, already important, and LinkedIn search, using local fixtures.",
  );
} finally {
  await ctx?.close();
  rmSync(dir, { recursive: true, force: true });
}
