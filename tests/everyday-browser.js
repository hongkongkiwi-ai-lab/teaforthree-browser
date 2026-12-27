// Exercise the actual extension against locally fulfilled pages only.
// These two test grants stand in for manually clicking the toolbar button.
import { launch } from "./live.js";
import { createServer } from "node:http";
import { once } from "node:events";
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
const server = createServer((req, res) => {
  const send = (x, code = 200) => {
    res.writeHead(code, { "content-type": "application/json" });
    res.end(JSON.stringify(x));
  };
  if (req.url === "/.well-known/t3/environment")
    return send({
      environmentId: "env-local",
      label: "Local T3",
      serverVersion: "test",
      orchestrationProtocolVersion: 2,
    });
  if (req.url === "/oauth/token")
    return send({
      token_type: "Bearer",
      access_token: "token-local",
      expires_in: 3600,
      scope: "orchestration:read orchestration:operate",
    });
  if (req.url === "/api/orchestration/shell")
    return send({
      projects: [{ id: "p1", name: "Demo", defaultModelSelection: { instanceId: "codex", model: "fixture" } }],
      threads: [],
      providers: [{ instanceId: "codex", name: "Codex", models: [{ id: "fixture", name: "Fixture" }] }],
    });
  res.writeHead(404);
  res.end();
});
let ctx;
try {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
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
  // Capture the URL passed to Chrome before any network redirect. Keep the
  // synthetic job search inside the temporary extension, even on first load.
  const html = join(dir, "panel.html");
  writeFileSync(
    html,
    readFileSync(html, "utf8").replace(
      "<head>",
      '<head><script src="local-search.js"></script>',
    ),
  );
  writeFileSync(
    join(dir, "local-search.js"),
    `
    const createTab = chrome.tabs.create.bind(chrome.tabs);
    chrome.tabs.create = options => createTab({...options,
      url: chrome.runtime.getURL("results.html")+"#"+encodeURIComponent(options.url)
    });
  `,
  );
  writeFileSync(join(dir, "results.html"), "<p>Marketing manager • London</p>");
  process.env.SIDECAR_TEST_EXTENSION = dir;
  const browser = await launch();
  ctx = browser.ctx;
  const panel = browser.panel;
  panel.setDefaultTimeout(5000);
  await panel.waitForSelector("#setup");
  await panel.fill("#link", base + "/pair#token=pair1");
  await panel.click("#connect button");
  await panel.waitForSelector("main:not([hidden])");
  await panel.waitForSelector("#suggestions:not([hidden])");
  await ctx.route("https://**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "mail.google.com")
      return route.fulfill({
        contentType: "text/html",
        body: '<main role="main"><h2 class="hP">Meeting tomorrow</h2><button aria-label="Not important" onclick="this.setAttribute(\'aria-label\',\'Important\')">Marker</button><button aria-label="Star">Star</button></main>',
      });
    return route.abort();
  });
  const mail = await ctx.newPage();
  await mail.goto("https://mail.google.com/mail/u/0/#inbox/abc");
  await mail.bringToFront();
  await panel.click("#moreTasks summary");
  const mark = panel
    .locator("#suggestions")
    .getByText("Mark this email as important");
  await panel.fill("#ask", "Can you mark and mail as important?");
  await panel.click("#send");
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
  await panel.locator("#suggestions").getByText("Find jobs on LinkedIn").click();
  await panel.getByPlaceholder("Role or keywords").fill("Marketing manager");
  await panel.getByPlaceholder("Location", { exact: true }).fill("London");
  const created = ctx.waitForEvent("page");
  await panel.click("#ok");
  const results = await created;
  await results.waitForSelector("p");
  const destination = new URL(
    decodeURIComponent(await results.evaluate(() => location.hash.slice(1))),
  );
  assert.equal(destination.origin, "https://www.linkedin.com");
  assert.equal(destination.pathname, "/jobs/search/");
  assert.equal(destination.searchParams.get("keywords"), "Marketing manager");
  assert.equal(destination.searchParams.get("location"), "London");
  console.log(
    "Pass: Gmail cancellation, changed subject, confirmation, verification, already important, and LinkedIn search, using local fixtures.",
  );
} finally {
  await ctx?.close();
  server.closeAllConnections();
  server.close();
  rmSync(dir, { recursive: true, force: true });
}
