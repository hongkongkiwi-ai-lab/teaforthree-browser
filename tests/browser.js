import { launch } from "./live.js";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { once } from "node:events";
const commands = [],
  errors = [];
let stale = false;
let thread,
  runs = [],
  messages = [];
const server = createServer((req, res) => {
  const send = (body) => {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(body));
  };
  if (req.url === "/page")
    return res.end(
      '<!doctype html><title>Checkout test</title><p>Visible project brief</p><div hidden>Not for sharing</div><button onclick="this.innerText=\'Saved\'">Save</button><input aria-label="Name"><input type="password" value="SECRET" aria-label="Password"><div contenteditable>Private draft</div>',
    );
  if (req.url === "/second")
    return res.end(
      "<!doctype html><title>Second page</title><p>Compare this option</p>",
    );
  if (req.url === "/.well-known/t3/environment")
    return send({
      orchestrationProtocolVersion: 2,
      label: "Test T3",
      environmentId: "test",
      serverVersion: "test",
    });
  if (req.url === "/oauth/token")
    return send({
      token_type: "Bearer",
      access_token: "fixture",
      expires_in: 3600,
      scope: "orchestration:read orchestration:operate",
    });
  if (req.headers.authorization !== "Bearer fixture") {
    res.writeHead(401);
    res.end();
    return;
  }
  if (req.url === "/api/auth/websocket-ticket")
    return send({ ticket: "fixture" });
  if (req.url === "/api/orchestration/shell")
    return send({
      projects: [
        {
          id: "project",
          title: "Example",
          defaultModelSelection: { instanceId: "codex", model: "fixture" },
        },
      ],
      threads: thread ? [thread] : [],
    });
  if (req.url.endsWith("/bounded"))
    return send({ projection: { thread, messages, runs } });
  res.writeHead(404);
  res.end();
});
const wss = new WebSocketServer({ server });
wss.on("connection", (socket) =>
  socket.on("message", (data) => {
    const { payload: c } = JSON.parse(data);
    commands.push(c);
    if (c.type === "thread.create") thread = { ...c, id: c.threadId };
    else if (c.type === "message.dispatch") {
      const runId = crypto.randomUUID();
      runs.push({
        id: runId,
        userMessageId: c.messageId,
        ordinal: runs.length + 1,
        status: "completed",
      });
      messages.push(
        { role: "user", text: c.text, runId },
        {
          role: "assistant",
          text: stale
            ? 'T3_ACTION {"source":1,"kind":"click","id":"E1"}'
            : 'Ready.\nT3_ACTION {"source":1,"kind":"fill","id":"E2","value":"Sam"}',
          runId,
        },
      );
    }
    socket.send(
      JSON.stringify({
        _tag: "Exit",
        requestId: "1",
        exit: { _tag: "Success", value: { sequence: 1 } },
      }),
    );
  }),
);
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
const { ctx, panel } = await launch();
try {
  panel.setDefaultTimeout(4000);
  panel.on("pageerror", (e) => errors.push(e.message));
  await panel.setViewportSize({ width: 370, height: 750 });
  if (process.env.SHOTS)
    await panel.screenshot({ path: process.env.SHOTS + "/connect.png" });
  await panel.fill("#link", base + "/pair#token=fixture");
  await panel.click("form button");
  await panel.waitForSelector("#empty");
  if (process.env.SHOTS)
    await panel.screenshot({ path: process.env.SHOTS + "/home.png" });
  const page = await ctx.newPage();
  await page.goto(base + "/page");
  await page.bringToFront();
  await panel.click("#actions");
  await panel.click("#attach");
  await panel.waitForSelector(".chip");
  const second = await ctx.newPage();
  await second.goto(base + "/second");
  await second.bringToFront();
  await panel.click("#attach");
  await panel.waitForFunction(
    () => document.querySelectorAll(".chip").length === 2,
  );
  await panel.fill("#ask", "Help me fill this out");
  await panel.click("#send");
  const preview = await panel.innerText("dialog");
  if (process.env.SHOTS)
    await panel.screenshot({ path: process.env.SHOTS + "/review.png" });
  assert.match(preview, /Visible project brief/);
  assert.match(preview, /Compare this option/);
  assert.doesNotMatch(preview, /SECRET|Password|Not for sharing|Private draft/);
  await panel.click("#cancel");
  assert.equal(commands.length, 0);
  await panel.click("#send");
  await panel.click("#ok");
  await panel.click("text=Review fill");
  assert.equal(await page.inputValue("input:first-of-type"), "");
  await panel.click("#ok");
  await panel.waitForSelector("#error");
  assert.match(await panel.innerText("#error"), /Return to the attached tab/);
  await page.bringToFront();
  await panel.click("text=Review fill");
  await panel.click("#ok");
  await page.waitForFunction(
    () => document.querySelector("input").value === "Sam",
  );
  assert.equal(commands[0].runtimeMode, "approval-required");
  assert.equal(commands[1].threadId, commands[0].threadId);
  await panel.fill("#ask", "follow up");
  await panel.click("#send");
  await panel.waitForFunction(
    () => document.querySelectorAll(".user").length === 2,
  );
  assert.equal(commands[2].text, "follow up");
  assert.equal(commands[2].threadId, commands[0].threadId);
  await panel.reload();
  await panel.waitForSelector(".assistant");
  await panel.click("#attach");
  await panel.waitForSelector(".chip");
  await panel.click(".chip button");
  assert.doesNotMatch(await panel.innerText("dialog"), /Sam/);
  await panel.click("#cancel");
  stale = true;
  await panel.click("#actions");
  await panel.click("#attach");
  await panel.waitForSelector(".chip");
  await panel.fill("#ask", "Click save");
  await panel.click("#send");
  await panel.click("#ok");
  await panel.click("text=Review click");
  await page.evaluate(
    () => (document.querySelector("button").textContent = "Delete"),
  );
  await panel.click("#ok");
  await panel.waitForSelector("#error");
  assert.equal(await page.innerText("button"), "Delete");
  await panel.click("#settings");
  await panel.click("#ok");
  await panel.waitForSelector("#setup");
  assert.deepEqual(errors, []);
  console.log(
    "Pass: pairing, 2 tabs, private fields, review/cancel, thread reuse, action confirmation, wrong tab, stale target, reconnect and disconnect.",
  );
} catch (e) {
  console.log("panel:", (await panel.innerText("body")).slice(0, 800), errors);
  throw e;
} finally {
  await ctx.close();
  wss.close();
  server.closeAllConnections();
  server.close();
}
