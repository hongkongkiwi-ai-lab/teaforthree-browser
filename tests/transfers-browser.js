import { launch } from "./live.js";
import {
  mkdtempSync,
  cpSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import { once } from "node:events";
import assert from "node:assert/strict";
const dir = mkdtempSync(join(tmpdir(), "tea-download-"));
let ctx,
  panel,
  redirects = 0;
const server = createServer((req, res) => {
  const json = (body) => {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(body));
  };
  if (req.url === "/.well-known/t3/environment")
    return json({
      orchestrationProtocolVersion: 2,
      label: "Test",
      environmentId: "test",
      serverVersion: "test",
    });
  if (req.url === "/oauth/token")
    return json({
      token_type: "Bearer",
      access_token: "fixture",
      expires_in: 3600,
      scope: "orchestration:read orchestration:operate",
    });
  if (req.url === "/api/orchestration/shell")
    return json({ projects: [{ id: "demo", title: "Test" }], threads: [] });
  if (req.url === "/file.txt") {
    res.setHeader("content-type", "text/plain");
    return res.end("test file");
  }
  if (req.url === "/redirect.txt") {
    res.writeHead(302, { location: "/other" });
    return res.end();
  }
  if (req.url === "/other") redirects++;
  res.setHeader("Content-Type", "text/html");
  res.end(
    '<title>Test account</title><p>Report pending</p><input type=file aria-label="Receipt"><a href="/file.txt">Report</a><a href="/redirect.txt">Redirect</a><a href="/other?key=secret">private</a>',
  );
});
try {
  // Stand in for accepting the native downloads prompt in this disposable profile.
  cpSync(process.env.SIDECAR_TEST_EXTENSION || "extension", dir, {
    recursive: true,
  });
  const path = join(dir, "manifest.json"),
    m = JSON.parse(readFileSync(path));
  m.optional_permissions = m.optional_permissions.filter(
    (p) => p !== "downloads",
  );
  m.permissions.push("downloads");
  writeFileSync(path, JSON.stringify(m));
  process.env.SIDECAR_TEST_EXTENSION = dir;
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  ({ ctx, panel } = await launch());
  panel.setDefaultTimeout(5000);
  await panel.fill("#link", base + "/pair#token=fixture");
  await panel.click("#connect button");
  await panel.waitForSelector("#empty");
  const page = await ctx.newPage();
  await page.goto(base + "/report");
  await page.bringToFront();
  const click = (name) =>
    panel.getByRole("button", { name, exact: true }).click();
  const tools = async (name) => {
    await panel.click("#add");
    await click("Tools");
    await click(name);
  };
  const close = () =>
    panel
      .locator("#studio")
      .getByRole("button", { name: "Close", exact: true })
      .click();
  await panel.click("#add");
  await click("Pick");
  await page.waitForSelector("html > div");
  await page.click("p");
  await click("Watch this text");
  await click("Start watch");
  await panel.waitForSelector("#studio:has-text('Watching')");
  await close();
  const sw = ctx.serviceWorkers()[0];
  await page.evaluate(
    () => (document.querySelector("p").textContent = "Report ready"),
  );
  await sw.evaluate(async () => {
    const key = Object.keys(await chrome.storage.session.get(null)).find((k) =>
      k.startsWith("tea-watch:"),
    );
    if (!(await chrome.alarms.get(key))) throw Error("Missing watch alarm");
    const changed = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("Watch did not fire")), 5000);
      const listener = (changes) => {
        if (changes[key]?.newValue) {
          clearTimeout(timer);
          chrome.storage.onChanged.removeListener(listener);
          resolve();
        }
      };
      chrome.storage.onChanged.addListener(listener);
    });
    await chrome.alarms.create(key, { when: Date.now() + 40 });
    await changed;
  });

  await tools("Page watches");
  assert.match(await panel.innerText("#studio"), /Change detected/);
  await click("Remove watch");
  await close();
  for (const change of [true, false]) {
    await tools("Website files");
    await click("Upload file");
    await panel
      .getByLabel("Local file")
      .setInputFiles({
        name: "receipt.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("sample receipt"),
      });
    await click("Review file");
    if (change)
      await page.evaluate(
        () => (document.querySelector("p").textContent = "Changed account"),
      );
    await click("Give file to website");
    await panel.waitForSelector("#studio:has-text('Transfer receipt')");
    assert.equal(
      await page.evaluate(() => document.querySelector("input").files.length),
      change ? 0 : 1,
    );
    if (!change)
      assert.equal(
        await page.evaluate(() =>
          document.querySelector("input").files[0].text(),
        ),
        "sample receipt",
      );
    await close();
  }
  await tools("Website files");
  await click("Download files");
  const boxes = panel.locator("#studio input[type=checkbox]");
  assert.equal(await boxes.count(), 2);
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await click("Review downloads");
  await click("Download selected");
  await panel.waitForSelector("#studio:has-text('Transfer receipt')", {
    timeout: 20000,
  });
  const result = await panel.innerText("#studio");
  assert.match(result, /file.txt · complete/);
  assert.match(result, /redirect.txt · Failed/);
  assert.equal(redirects, 0);
  console.log(
    "Pass: watch alarm, changed upload target, file contents, partial download batch and blocked redirect.",
  );
} catch (e) {
  if (panel) console.error((await panel.innerText("body")).slice(-520));
  throw e;
} finally {
  await ctx?.close();
  server.close();
  rmSync(dir, { recursive: true, force: true });
}
