import { launch } from "./live.js";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";

let mode = "ok"; // "ok" | "no_projects" | "offline" | "auth_expired"
let validToken = "token-v1";
let pairCount = 0;

const server = createServer((req, res) => {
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
                defaultModelSelection: { instanceId: "codex", model: "fixture" },
              },
            ],
      threads:
        mode === "no_projects"
          ? []
          : [{ id: "t1", projectId: "p1", title: "Welcome" }],
    });
  }
  if (req.url.endsWith("/bounded")) {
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
  // 1. Disconnected initial state
  await panel.waitForSelector("#setup");
  assert.equal(await panel.textContent("#connBadge"), "Not connected");
  assert.equal(await panel.getAttribute("#connBadge", "data-tone"), "idle");
  assert.equal(await panel.isVisible("#setup"), true);
  assert.equal(await panel.locator("#quickStart").count(), 0);
  assert.equal(await panel.locator("#localTask").count(), 0);
  assert.equal(await panel.locator("#quickTasks").count(), 0);
  assert.equal(
    (await panel.textContent("#setupTitle")).trim(),
    "Connect to T3 Code",
  );

  // 2. Live pairing input validation
  await panel.fill("#link", "https://example.com/pair#token=bad");
  await panel.waitForSelector("#linkHint:not([hidden])");
  assert.equal(await panel.getAttribute("#linkHint", "data-tone"), "warn");
  await panel.fill("#link", base + "/pair#token=pair1");
  assert.equal(await panel.getAttribute("#linkHint", "data-tone"), "ok");

  // 3. Failed pairing (unreachable port) shows setupNotice & resets badge
  await panel.fill("#link", "http://127.0.0.1:1/pair#token=unreachable");
  await panel.click("#connect button");
  await panel.waitForSelector("#setupNotice:not([hidden])");
  assert.match(await panel.textContent("#setupNotice"), /Cannot reach local T3/);
  assert.equal(await panel.textContent("#connBadge"), "Not connected");

  // 4. Successful pairing -> Connected
  await panel.fill("#link", base + "/pair#token=pair1");
  await panel.click("#connect button");
  await panel.waitForSelector("main:not([hidden])");
  await panel.waitForFunction(
    () => document.querySelector("#connBadge")?.textContent === "Connected",
  );
  assert.equal(await panel.getAttribute("#connBadge", "data-tone"), "ok");
  assert.equal(await panel.isVisible("#connBanner"), false);

  // 5. No projects state -> banner + Retry recovery
  mode = "no_projects";
  await panel.click("#refresh");
  await panel.waitForSelector("#connBanner:not([hidden])");
  assert.equal(await panel.textContent("#connBadge"), "No projects");
  assert.match(await panel.textContent("#connBanner"), /No projects in T3 Code/);
  mode = "ok";
  await panel.locator("#connBanner button", { hasText: "Retry" }).click();
  await panel.waitForFunction(
    () => document.querySelector("#connBadge")?.textContent === "Connected",
  );
  assert.equal(await panel.isVisible("#connBanner"), false);

  // 6. Offline state -> banner + Retry recovery
  mode = "offline";
  await panel.click("#refresh");
  await panel.waitForSelector("#connBanner:not([hidden])");
  assert.equal(await panel.textContent("#connBadge"), "Offline");
  assert.match(await panel.textContent("#connBanner"), /Cannot reach local T3/);
  mode = "ok";
  await panel.locator("#connBanner button", { hasText: "Retry" }).click();
  await panel.waitForFunction(
    () => document.querySelector("#connBadge")?.textContent === "Connected",
  );
  assert.equal(await panel.isVisible("#connBanner"), false);

  // 7. Auth expired state -> banner + in-place Reconnect
  mode = "auth_expired";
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
