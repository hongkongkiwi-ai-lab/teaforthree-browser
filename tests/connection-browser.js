import { launch } from "./live.js";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";

let mode = "ok"; // "ok" | "loading" | "no_projects" | "offline" | "auth_expired"
let validToken = "token-v1";
let pairCount = 0;
let releaseThread;
const threadGate = new Promise((resolve) => {
  releaseThread = resolve;
});

const server = createServer(async (req, res) => {
  const send = (x, code = 200) => {
    res.writeHead(code, { "content-type": "application/json" });
    res.end(JSON.stringify(x));
  };
  if (req.url === "/.well-known/t3/environment") {
    return send({
      environmentId: "env-conn",
      label: "Local T3",
      serverVersion: "test",
      orchestrationProtocolVersion: 2,
    });
  }
  if (req.url === "/oauth/token") {
    pairCount++;
    validToken = "token-v" + pairCount;
    return send({
      token_type: "Bearer",
      access_token: validToken,
      expires_in: 3600,
      scope: "orchestration:read orchestration:operate",
    });
  }
  if (req.headers.authorization !== "Bearer " + validToken) {
    return send({ error: "unauthorized" }, 401);
  }
  if (mode === "offline") return send({ error: "unavailable" }, 503);
  if (mode === "auth_expired") return send({ error: "revoked" }, 401);
  if (req.url === "/api/orchestration/shell") {
    return send({
      projects:
        mode === "no_projects"
          ? []
          : [
              {
                id: "p1",
                title: "Demo Project",
                defaultModelSelection: {
                  instanceId: "codex",
                  model: "fixture",
                },
              },
            ],
      threads:
        mode === "no_projects"
          ? []
          : [{ id: "t1", projectId: "p1", title: "Welcome" }],
    });
  }
  if (req.url.endsWith("/bounded")) {
    if (mode === "loading") await threadGate;
    return send({
      projection: {
        thread: {
          id: "t1",
          projectId: "p1",
          title: "Welcome",
          runtimeMode: "approval-required",
          modelSelection: { instanceId: "codex", model: "fixture" },
        },
        messages: [],
        runs: [],
      },
    });
  }
  res.writeHead(404);
  res.end();
});

server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
const { ctx, panel } = await launch();
panel.setDefaultTimeout(6000);

try {
  await panel.setViewportSize({ width: 320, height: 600 });
  const checkWidth = async () => {
    assert.ok(
      await panel.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll(
            "#setup, #composer, #scroll, #connBanner",
          ),
        ].every((node) => node.scrollWidth <= node.clientWidth),
      ),
    );
  };
  // 1. Disconnected initial state
  await panel.waitForSelector("#setup");
  assert.equal(await panel.textContent("#connBadge"), "Not connected");
  assert.equal(await panel.getAttribute("#connBadge", "data-tone"), "idle");
  assert.equal(await panel.isVisible("#setup"), true);
  for (const id of ["#new", "#more", "#add", "#send", "#starters"])
    assert.equal(await panel.isVisible(id), false, id);
  assert.equal(await panel.locator("#quickStart").count(), 0);
  assert.equal(await panel.locator("#localTask").count(), 0);
  assert.equal(await panel.locator("#quickTasks").count(), 0);
  assert.equal(
    (await panel.textContent("#setupTitle")).trim(),
    "Connect to T3 Code",
  );

  await checkWidth();
  // 2. Live pairing input validation
  await panel.fill("#link", "https://example.com/pair#token=bad");
  await panel.waitForSelector("#linkHint:not([hidden])");
  assert.equal(await panel.getAttribute("#linkHint", "data-tone"), "warn");
  await panel.click("#connect button");
  assert.equal(await panel.getAttribute("#link", "aria-invalid"), "true");
  assert.equal(await panel.isVisible("#error"), false);
  assert.equal(await panel.isVisible("#linkHint"), true);
  assert.equal(pairCount, 0);
  await panel.fill("#link", base + "/pair#token=pair1");
  assert.equal(await panel.getAttribute("#linkHint", "data-tone"), "ok");

  // 3. Failed pairing (unreachable port) shows setupNotice & resets badge
  await panel.fill("#link", "http://127.0.0.1:1/pair#token=unreachable");
  await panel.click("#connect button");
  await panel.waitForSelector("#setupNotice:not([hidden])");
  assert.match(
    await panel.textContent("#setupNotice"),
    /Cannot reach local T3/,
  );
  assert.equal(await panel.textContent("#connBadge"), "Not connected");

  assert.equal(await panel.isVisible("#error"), false);
  // Pasting t3 pair output connects automatically, exclusively over loopback.
  const lan = base.replace("127.0.0.1", "192.168.1.42") + "/pair#token=pair1";
  const app = "t3code://pair?pairingUrl=" + encodeURIComponent(lan);
  const destinations = [];
  panel.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol === "http:") destinations.push(url.origin);
  });
  await panel.locator("#link").evaluate((el, text) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", text);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData, cancelable: true }),
    );
  }, `Pairing URL: ${lan}\nApp link: ${app}\nToken: pair1`);
  await panel.waitForSelector("main:not([hidden])");
  await panel.waitForFunction(
    () => document.querySelector("#connBadge")?.textContent === "Connected",
  );
  assert.equal(pairCount, 1);
  assert.deepEqual([...new Set(destinations)], [base]);
  assert.equal(await panel.getAttribute("#connBadge", "data-tone"), "ok");
  assert.equal(await panel.isVisible("#connBanner"), false);

  await checkWidth();
  await panel.waitForSelector("#pageIdeas");
  assert.equal(await panel.locator("#starters button:visible").count(), 3);
  assert.equal(await panel.isVisible("#otherIdeas button:first-child"), false);
  await panel.locator("#moreTasks summary").press("Enter");
  await panel.waitForSelector("#otherIdeas button");
  await checkWidth();
  await panel.locator("#moreTasks summary").press("Enter");
  assert.equal(await panel.isVisible("#provider"), false);
  for (const [trigger, menu] of [
    ["#add", "#addMenu"],
    ["#more", "#panelMenu"],
  ]) {
    await panel.focus(trigger);
    await panel.keyboard.press("Enter");
    await panel.waitForSelector(menu);
    await panel.keyboard.press("Tab");
    assert.ok(await panel.locator(menu + " :focus").count());
    await panel.keyboard.press("Escape");
    assert.equal(await panel.isVisible(menu), false);
    assert.ok(await panel.locator(trigger + ":focus").count());
  }
  await panel.focus("#model summary");
  await panel.keyboard.press("Enter");
  await panel.fill("#slug", "other-model");
  await panel.click("#model summary");
  assert.match(await panel.innerText("#model summary"), /other-model/);
  await panel.click("#more");
  await panel.click("#settings");
  assert.equal(
    await panel.locator("dialog[open]").evaluate((node) => node.scrollTop),
    0,
  );
  await panel.click("#ok");
  await panel.waitForSelector("#dialogTitle:has-text('Disconnect')");
  assert.match(
    await panel.innerText("#detail"),
    /boards, prompts, watches and schedules/,
  );
  await panel.click("#cancel");
  assert.equal(await panel.textContent("#connBadge"), "Connected");
  await panel.click("#more");
  await panel.click("#workspace");
  await panel.getByRole("button", { name: "Dock", exact: true }).click();
  assert.ok(
    await panel.evaluate(
      () =>
        document.querySelector("#send").getBoundingClientRect().bottom <=
        document.querySelector("#workspacePanel").getBoundingClientRect().top,
    ),
  );
  await panel
    .locator("#workspacePanel")
    .getByText("Close", { exact: true })
    .click();
  await panel.fill("#ask", "Draft for later");
  // 5. No projects state -> banner + Retry recovery
  mode = "no_projects";
  await panel.click("#more");
  await panel.click("#refresh");
  await panel.waitForSelector("#connBanner:not([hidden])");
  assert.equal(await panel.textContent("#connBadge"), "No projects");
  assert.match(
    await panel.textContent("#connBanner"),
    /No projects in T3 Code/,
  );
  assert.equal(await panel.isVisible("#send"), false);
  assert.equal(await panel.isVisible("#error"), false);
  await checkWidth();
  mode = "ok";
  await panel.locator("#connBanner button", { hasText: "Retry" }).click();
  await panel.waitForFunction(
    () => document.querySelector("#connBadge")?.textContent === "Connected",
  );
  assert.equal(await panel.isVisible("#connBanner"), false);

  // 6. Offline state -> banner + Retry recovery
  mode = "offline";
  await panel.click("#more");
  await panel.click("#refresh");
  await panel.waitForSelector("#connBanner:not([hidden])");
  assert.equal(await panel.textContent("#connBadge"), "Offline");
  assert.match(await panel.textContent("#connBanner"), /Cannot reach local T3/);
  assert.equal(await panel.isVisible("#send"), false);
  assert.equal(await panel.isVisible("#error"), false);
  await checkWidth();
  mode = "ok";
  await panel.locator("#connBanner button", { hasText: "Retry" }).click();
  await panel.waitForFunction(
    () => document.querySelector("#connBadge")?.textContent === "Connected",
  );
  assert.equal(await panel.isVisible("#connBanner"), false);

  assert.equal(await panel.inputValue("#ask"), "Draft for later");
  await panel.fill("#ask", "");
  mode = "loading";
  const request = panel.waitForRequest(/\/bounded$/);
  await panel.selectOption("#thread", "t1");
  await request;
  assert.equal(await panel.isDisabled("#workspace"), true);
  assert.equal(await panel.isDisabled("#send"), true);
  releaseThread();
  mode = "ok";
  await panel.waitForSelector("#emptyThread");
  assert.equal(await panel.isEnabled("#workspace"), true);
  // 7. Auth expired state -> banner + in-place Reconnect
  mode = "auth_expired";
  await panel.click("#more");
  await panel.click("#refresh");
  await panel.waitForSelector("#connBanner:not([hidden])");
  assert.equal(await panel.textContent("#connBadge"), "Expired");
  assert.equal(await panel.getAttribute("#connBadge", "data-tone"), "err");
  assert.match(
    await panel.textContent("#connBanner"),
    /T3 session expired or revoked/,
  );
  assert.equal(
    await panel.locator("#connBanner button", { hasText: "Retry" }).count(),
    0,
  );
  await panel.locator("#connBanner button", { hasText: "Reconnect" }).click();
  await panel.waitForSelector("#setup:not([hidden])");
  assert.match(await panel.textContent("#setupTitle"), /Reconnect/);
  assert.equal(await panel.isVisible("#setupNotice"), true);

  mode = "ok";
  await panel.fill("#link", base + "/pair#token=pair2");
  await panel.click("#connect button");
  await panel.waitForSelector("main:not([hidden])");
  await panel.waitForFunction(
    () => document.querySelector("#connBadge")?.textContent === "Connected",
  );
  assert.equal(await panel.isVisible("#connBanner"), false);

  console.log(
    "Pass: disconnected setup, live validation, offline pairing error, connected badge, no-projects, offline retry, and expired in-place reconnect.",
  );
} finally {
  await ctx.close();
  server.closeAllConnections();
  server.close();
}
