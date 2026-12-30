import { guidedChecks } from "./guided-browser.js";
import { studioChecks, checkSlides } from "./studio-browser.js";
import { launch } from "./live.js";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { once } from "node:events";
const commands = [],
  errors = [];
let failHistory = false;
let stale = false,
  rejectStop = false;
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
  if (req.url.endsWith("/bounded") && failHistory) {
    res.writeHead(503);
    res.end();
    return;
  }
  if (req.url.endsWith("/bounded"))
    return send({ projection: { thread, messages, runs } });
  res.writeHead(404);
  res.end();
});
const wss = new WebSocketServer({ server });
wss.on("connection", (socket) =>
  socket.on("message", (data) => {
    const { payload: c, tag } = JSON.parse(data);
    // Simulate a host without live delivery. History must still work.
    if (tag === "orchestration.subscribeThread") return socket.close();
    if (tag === "tools.list" || tag === "mcpGateway.servers") {
      assert.equal(c.projectId, "project");
      const value =
        tag === "tools.list"
          ? { mcpServers: [{ name: "Calendar", enabled: true }], skills: [] }
          : {
              enabled: true,
              servers: [{ name: "Calendar", signIn: "signed-in" }],
            };
      return socket.send(
        JSON.stringify({
          _tag: "Exit",
          requestId: "1",
          exit: { _tag: "Success", value },
        }),
      );
    }
    commands.push(c);
    if (rejectStop && c.type === "run.interrupt") {
      socket.send(
        JSON.stringify({
          _tag: "Exit",
          requestId: "1",
          exit: {
            _tag: "Failure",
            cause: [{ error: { message: "Interrupt rejected" } }],
          },
        }),
      );
      return;
    }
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
        { role: "user", id: c.messageId, text: c.text, runId },
        {
          role: "assistant",
          text: c.text.includes("[Tea view]")
            ? `## Review
- [ ] Read listings
- [x] Choose region

| Question | Answer |
| --- | --- |
| Company? | Sample |
| Role? | Developer |

| Time | Event | Details |
| --- | --- | --- |
| Today | Prepare | Review CV |
| Friday | Call | Check time |

\`\`\`html
<img src=x onerror=alert(1)>
\`\`\`
`
            : c.text.includes("[Tea for Three widget]")
              ? `Two options.
| Stay | Cost | Walk | Source | Follow-up |
| --- | --- | --- | --- | --- |
| Inn | $210 | 2 min | https://example.com/inn | Check baggage storage? |
| House | $180 | 15 min | javascript:alert(1) | Check fees? |
End of comparison.`
              : stale
                ? 'T3_ACTION {"source":1,"kind":"click","id":"E1"}'
                : 'Ready. See "Visible project brief" [1].\nT3_ACTION {"source":1,"kind":"fill","id":"E2","value":"Sam"}',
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
  panel.setDefaultTimeout(15000);
  panel.on("pageerror", (e) => errors.push(e.message));
  await panel.setViewportSize({ width: 370, height: 750 });
  if (process.env.SHOTS)
    await panel.screenshot({ path: process.env.SHOTS + "/connect.png" });
  await panel.fill("#link", base + "/pair#token=fixture");
  await panel.click("#connect button");
  await panel.waitForSelector("#empty");
  if (process.env.SHOTS)
    await panel.screenshot({ path: process.env.SHOTS + "/home.png" });
  const page = await ctx.newPage();
  await page.goto(base + "/page");
  await page.bringToFront();
  await panel.click("#add");
  await panel.click("#apps");
  await panel.waitForSelector("#detail :text('Enabled · Signed in')");
  await panel.click("text=Use in draft");
  assert.equal(await panel.inputValue("#ask"), "Use Calendar to ");
  await panel.click("#send");
  await panel.waitForSelector("h2:has-text('connected apps')");
  await panel.click("#cancel");
  await panel.fill("#ask", "");
  await panel.selectOption("#route", "auto");
  await page.bringToFront();
  await page.evaluate(() =>
    getSelection().selectAllChildren(document.querySelector("p")),
  );
  await ctx.serviceWorkers()[0].evaluate(async () => {
    const [tab] = await chrome.tabs.query({
      lastFocusedWindow: true,
      active: true,
    });
    const [s] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => String(getSelection()),
    });
    const hash = Array.from(
      new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(s.result),
        ),
      ),
      (v) => v.toString(16).padStart(2, "0"),
    ).join("");
    await chrome.storage.session.set({
      ["selection" + tab.windowId]: {
        id: tab.id,
        doc: s.documentId,
        time: Date.now(),
        action: "explain",
        hash,
      },
    });
  });
  await panel.waitForSelector(".chip");
  await panel.waitForFunction(() =>
    document.querySelector("#ask").value.includes("Explain"),
  );
  await panel.click(".chip button:last-child");
  await page.evaluate(() => getSelection().removeAllRanges());
  await panel.fill("#ask", "");
  await guidedChecks(panel, page);
  await studioChecks(panel, page);
  await panel.click("#add");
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
  await panel.fill("#ask", "Compare @second");
  await panel.press("#ask", "Enter");
  assert.equal(await panel.inputValue("#ask"), "Compare [2] ");
  await panel.click("#more");
  await panel.click("#schedule");
  assert.equal(await panel.isVisible("#jobTime"), false);
  await panel.click("#cancel");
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
  await panel.waitForFunction(() =>
    document
      .querySelector("#status")
      .textContent.includes("Verified the field"),
  );
  assert.equal(commands[0].runtimeMode, "approval-required");
  assert.equal(commands[1].threadId, commands[0].threadId);
  await checkSlides(panel);
  await panel.click("#continueAction");
  await panel.waitForSelector("dialog[open] #detail");
  assert.match(await panel.innerText("#detail"), /Visible project brief/);
  assert.equal(commands.length, 2);
  await panel.click("#cancel");
  await panel.click(".chip button:last-child");
  await panel.fill("#ask", "follow up");
  await panel.click("#send");
  await panel.waitForFunction(
    () => document.querySelectorAll(".user").length === 2,
  );
  assert.equal(commands[2].text, "follow up");
  assert.equal(commands[2].threadId, commands[0].threadId);
  await panel.reload();
  await panel.waitForSelector(".assistant");
  await second.close();
  await page.bringToFront();
  await page.evaluate(
    () => (document.querySelector("p").textContent = "New brief"),
  );
  await panel.click('.assistant button:has-text("Checkout test")');
  await panel.click("text=Compare with current tab");
  await panel.waitForSelector("#detail :text('Text differs')");
  assert.match(await panel.innerText("#detail"), /New brief/);
  await panel.click("#cancel");
  await page.evaluate(
    () => (document.querySelector("p").textContent = "Visible project brief"),
  );
  await panel.click(".assistant .inline-cite");
  await panel.waitForSelector('dialog[open] input[aria-label="Quote to locate on page"]');
  assert.equal(
    await panel.inputValue('dialog[open] input[aria-label="Quote to locate on page"]'),
    "Visible project brief",
  );
  await panel.click("text=Locate on page");
  await panel.waitForSelector("#detail :text('Highlighted on the active tab.')");
  assert.equal(
    await page.evaluate(() => window.getSelection()?.toString()),
    "Visible project brief",
  );
  await page.evaluate(() => window.getSelection()?.removeAllRanges());
  await panel.click("#cancel");
  await panel.fill("#ask", "/nope");
  await panel.click("#send");
  await panel.waitForSelector("#error");
  assert.match(await panel.innerText("#error"), /Unknown slash command \/nope/);
  await panel.fill("#ask", "/summarize focus on brief");
  const beforeSlash = commands.length;
  const beforeAssistant = await panel.locator(".assistant").count();
  await panel.click("#send");
  await panel.waitForFunction(
    (n) => document.querySelectorAll(".assistant").length === n,
    beforeAssistant + 1,
  );
  assert.equal(commands.length, beforeSlash + 1);
  assert.match(commands[beforeSlash].text, /Summarize the attached content clearly/);
  assert.match(commands[beforeSlash].text, /Focus: focus on brief/);
  await panel.click('.assistant button:has-text("Second page")');
  assert.match(await panel.innerText("#detail"), /Compare this option/);
  await panel.click("#cancel");
  assert.equal(await panel.locator("text=Review fill").count(), 0);
  await page.bringToFront();
  await panel.click("#attach");
  await panel.waitForSelector(".chip");
  await panel.click(".chip button");
  assert.doesNotMatch(await panel.innerText("dialog"), /Sam/);
  await panel.click("#cancel");
  stale = true;
  await panel.click("#add");
  await panel.click("#actions");
  await panel.click("#attach");
  await panel.waitForSelector(".chip");
  await panel.fill("#ask", "Click save");
  await panel.click("#send");
  await panel.click("#ok");
  await panel.click("text=Review click");
  await page.evaluate(
    () => (document.querySelector("p").textContent = "Recipient changed"),
  );
  await panel.click("#ok");
  await panel.waitForSelector("#error");
  assert.equal(await page.innerText("button"), "Save");
  await page.evaluate(
    () => (document.querySelector("p").textContent = "Visible project brief"),
  );
  await page.evaluate(
    () => (document.querySelector("button").textContent = "Save"),
  );
  await panel.click("#attach");
  await panel.waitForSelector(".chip");
  await panel.fill("#ask", "Click save again");
  await panel.click("#send");
  await panel.click("#ok");
  // The rejected first action is still visible until the next reply arrives.
  await panel
    .locator(".user")
    .filter({ hasText: "Click save again" })
    .waitFor();
  // Polling can redraw this control between animation frames in a background tab.
  // Exercise keyboard approval here, keeping pointer approval in the first scenario.
  await panel
    .locator(".assistant")
    .last()
    .getByRole("button", { name: "Review click", exact: true })
    .press("Enter");
  await panel.click("#ok");
  await panel.waitForFunction(() =>
    document.querySelector("#status").textContent.includes("Control changed"),
  );
  assert.equal(await page.innerText("button"), "Saved");
  assert.equal(await panel.isVisible("#accounts"), false);
  const firstThread = await panel.inputValue("#thread");
  runs.at(-1).status = "running";
  await panel.click("#more");
  await panel.click("#refresh");
  await panel.waitForSelector("#stop");
  // Keep the outage active until even a throttled background panel sees it.
  failHistory = true;
  await panel.waitForSelector("#connBanner");
  assert.equal(await panel.isVisible("#send"), false);
  await panel.waitForFunction(() =>
    document.querySelector("#status").textContent.includes("Retrying"),
  );
  runs.at(-1).status = "completed";
  failHistory = false;
  await panel.waitForSelector("#send");
  assert.equal(await panel.isVisible("#connBanner"), false);
  console.log("Pass: transient history failure recovers the active run.");
  runs.at(-1).status = "running";
  await panel.click("#more");
  await panel.click("#refresh");
  await panel.waitForSelector("#stop");
  await panel.click("#stop");
  runs.at(-1).status = "completed";
  await panel.click("#ok");
  await panel.waitForSelector("#send");
  assert.ok(!commands.some((c) => c.type === "run.interrupt"));
  runs.at(-1).status = "running";
  await panel.click("#more");
  await panel.click("#refresh");
  await panel.waitForSelector("#stop");
  await panel.click("#stop");
  runs.at(-1).status = "completed";
  runs.push({
    id: crypto.randomUUID(),
    ordinal: runs.length + 1,
    status: "waiting",
  });
  await panel.click("#ok");
  await panel.waitForFunction(() =>
    document.querySelector("#status").textContent.includes("Waiting for input"),
  );
  assert.ok(!commands.some((c) => c.type === "run.interrupt"));
  rejectStop = true;
  await panel.click("#stop");
  await panel.click("#ok");
  await panel.waitForSelector("#error");
  assert.match(await panel.innerText("#error"), /Interrupt rejected/);
  assert.ok(await panel.isEnabled("#stop"));
  rejectStop = false;
  await panel.bringToFront();
  await ctx.serviceWorkers()[0].evaluate(async () => {
    const windowId = (await chrome.windows.getLastFocused()).id;
    await chrome.runtime
      .sendMessage({ type: "review-stop", windowId })
      .catch(() => {});
  });
  await panel.waitForSelector("dialog[open]");
  await panel.click("#ok");
  await panel.waitForFunction(() =>
    document.querySelector("#status").textContent.includes("Stop requested"),
  );
  assert.equal(commands.at(-1).runId, runs.at(-1).id);
  runs.at(-1).status = "interrupted";
  await panel.click("#more");
  await panel.click("#refresh");
  await panel.waitForSelector("#send");
  await panel.fill("#ask", "Private work shortcut");
  await panel.click("#add");
  await panel.click("#prompts");
  await panel.fill("#shortcutName", "work");
  await panel.click("#ok");
  await panel.waitForFunction(
    () => document.querySelector("#status").textContent === "Saved /work",
  );
  await panel.fill("#ask", "Use /work");
  await panel.waitForSelector("#choices button");
  await panel.press("#ask", "Tab");
  assert.equal(await panel.inputValue("#ask"), "Use Private work shortcut");
  await panel.click("#add");
  await panel.click("#prompts");
  await panel.fill("#shortcutName", "WORK");
  assert.ok(await panel.isDisabled("#ok"));
  await panel.click("#cancel");
  await panel.click("#more");
  await panel.click("#schedule");
  await panel.check("#repeatDaily");
  await panel.click("#ok");
  await panel.waitForFunction(() =>
    document.querySelector("#status").textContent.includes("Scheduled for"),
  );
  await panel.click("#more");
  await panel.click("#schedule");
  await panel.click("text=Cancel schedule");
  await panel.waitForSelector(".job", { state: "detached" });
  await panel.click("#cancel");
  await panel.fill("#ask", "");
  await panel.selectOption("#route", "widget");
  await panel.fill("#ask", "Compare prices for hotels");
  await panel.click("#send");
  await panel.waitForSelector(".comparison");
  assert.match(commands.at(-1).text, /html_render/);
  await panel.click(".comparison button:has-text('View table')");
  assert.equal(await panel.locator(".compare-grid tbody tr").count(), 2);
  await panel.click(".comparison button:has-text('View cards')");
  const count = commands.length;
  assert.equal(await panel.innerText(".compare-detail strong"), "House");
  assert.equal(await panel.locator(".comparison a").count(), 0);
  await panel.selectOption(".compare-tools select", "2");
  assert.equal(await panel.innerText(".compare-detail strong"), "Inn");
  assert.equal(
    await panel.getAttribute(".comparison a", "href"),
    "https://example.com/inn",
  );
  await panel.click(".compare-tools button");
  assert.equal(await panel.innerText(".compare-detail strong"), "House");
  await panel.click(".compare-list button:has-text('Inn')");
  await panel.fill("#ask", "Existing draft");
  await panel.click('.compare-detail button:has-text("Add to draft")');
  assert.equal(
    await panel.inputValue("#ask"),
    "Existing draft\nCheck baggage storage?",
  );
  assert.equal(commands.length, count);
  assert.equal(await panel.inputValue("#route"), "chat");
  assert.match(
    await panel.locator(".assistant .answer").last().innerText(),
    /End of comparison/,
  );
  await panel.fill("#ask", "");
  console.log(
    "Pass: widget, ranking, source links, follow-up draft and export",
  );
  await panel.click('.compare-detail button:has-text("Shortlist")');
  await panel.click('.shortlist button:has-text("Draft shortlist")');
  assert.match(await panel.inputValue("#ask"), /Stay: Inn/);
  assert.equal(commands.length, count);
  await panel.fill("#ask", "");
  await panel
    .locator(".assistant:has(.comparison) button:text-is('Edit on board')")
    .last()
    .click();
  await panel.waitForSelector("#workspacePanel .shortlist strong");
  await panel.getByRole("dialog").getByText("Close", { exact: true }).click();
  await panel.click("#more");
  await panel.click("#findChat");
  await panel.fill("#queryChat", "End of comparison");
  assert.equal(await panel.innerText("#matchCount"), "1/1");
  await panel.click("#closeSearch");
  await panel.selectOption("#route", "plan");
  await panel.fill("#ask", "Create a plan");
  await panel.click("#send");
  await panel.waitForSelector(".tea-card progress");
  await panel.check(".tea-card input:first-of-type >> nth=0");
  assert.equal(await panel.innerText(".tea-card strong"), "2 of 2 complete");
  await panel.click("text=Show answer");
  assert.equal(await panel.innerText(".tea-card p"), "Sample");
  await panel.click('.tea-card button:text-is("Next")');
  assert.equal(await panel.innerText(".tea-card h3"), "Role?");
  await panel.click(".timeline summary >> nth=0");
  assert.match(await panel.innerText(".timeline"), /Review CV/);
  assert.equal(await panel.locator(".rich-reply img").count(), 0);
  await panel.click("text=Draft progress update");
  assert.match(await panel.inputValue("#ask"), /\[x\] Read listings/);
  await panel.fill("#ask", "");
  console.log("Pass: plan progress, study cards, timeline and inert code");
  await panel.bringToFront();
  await panel.fill("#ask", "Keep my question");
  messages.push({
    role: "assistant",
    id: crypto.randomUUID(),
    text: "Updated in T3\n- [ ] Check salary",
  });
  await panel.waitForSelector('.rich-reply:has-text("Updated in T3")', {
    timeout: 11000,
  });
  assert.equal(await panel.inputValue("#ask"), "Keep my question");
  assert.equal(await panel.innerText(".shortlist strong"), "Shortlist · 1");
  await panel.fill("#ask", "");
  console.log(
    "Pass: remote turn refreshed without disturbing the draft or shortlist.",
  );
  await panel
    .locator(".assistant button:text-is('Save answer')")
    .last()
    .click();
  await panel.click("#more");
  await panel.click("#library");
  await panel.getByText("Saved answers", { exact: true }).click();
  await panel
    .locator(".tea-results button")
    .filter({ hasText: "Updated in T3" })
    .waitFor();
  await panel.getByLabel("Search this project").fill("Check salary");
  await panel.getByText("Search messages", { exact: true }).click();
  await panel
    .locator(".tea-results button")
    .filter({ hasText: "Check salary" })
    .click();
  await panel.waitForSelector(".message.found");
  messages.push({
    role: "assistant",
    id: crypto.randomUUID(),
    text: "| Field | Type | Options |\n|---|---|---|\n| Private note | text | |\n| City | text | |",
  });
  await panel.click("#more");
  await panel.click("#refresh");
  await panel.getByPlaceholder("Private note").fill("session-only");
  await panel.reload();
  await panel.getByPlaceholder("Private note").waitFor();
  assert.equal(
    await panel.getByPlaceholder("Private note").inputValue(),
    "session-only",
  );
  assert.equal(
    await ctx
      .serviceWorkers()[0]
      .evaluate(async () =>
        JSON.stringify(await chrome.storage.local.get(null)).includes(
          "session-only",
        ),
      ),
    false,
  );
  await panel.click("#more");
  await panel.click("#workspace");
  const desk = panel.locator("#workspacePanel");
  await desk.getByText("Dock", { exact: true }).click();
  await panel.waitForSelector("body.workspace-open");
  await desk.getByText("Expand", { exact: true }).click();
  await desk.getByPlaceholder("Folder").fill("Research");
  await desk.getByText("Move", { exact: true }).click();
  await desk.getByText("Pin", { exact: true }).click();
  await panel.waitForFunction(() =>
    document
      .querySelector("#thread")
      .selectedOptions[0].text.startsWith("★ Research"),
  );
  const board = desk.getByPlaceholder("Board Markdown");
  const example =
    "| Field | Type | Options |\n| --- | --- | --- |\n| Region | choice | East,West |\n| Notes | text | |";
  await board.fill(example);
  await desk.getByText("Save locally", { exact: true }).click();
  await desk.getByText("Preview", { exact: true }).click();
  await desk.getByLabel("Region", { exact: true }).selectOption("West");
  await desk.getByPlaceholder("Notes", { exact: true }).fill("Remote");
  await desk.getByText("Review answers", { exact: true }).click();
  assert.match(await panel.inputValue("#ask"), /Region: West/);
  await panel.fill("#ask", "");
  await panel.click("#more");
  await panel.click("#workspace");
  assert.equal(await board.inputValue(), example);
  await board.fill(
    "| Task | Status | Owner | Due |\n| --- | --- | --- | --- |\n| Test | Open | Me | Today |\n| Review | Done | Me | Today |",
  );
  await desk.getByText("Preview", { exact: true }).click();
  await desk.getByLabel("Status for Test").selectOption("Done");
  await desk.getByText("2 of 2 done").waitFor();
  await desk.getByText("Transfer between devices").click();
  await desk.getByText("Draft checkpoint in conversation").click();
  const checkpoint = await panel.inputValue("#ask");
  assert.match(checkpoint, /Tea board checkpoint/);
  assert.match(checkpoint, /"statuses"/);
  assert.doesNotMatch(checkpoint, /session-only/);
  await panel.fill("#ask", "");
  messages.push({ role: "user", id: crypto.randomUUID(), text: checkpoint });
  await panel.click("#more");
  await panel.click("#refresh");
  await panel.getByText("Resume board", { exact: true }).click();
  panel.once("dialog", (d) => d.accept());
  await desk.getByText("Load local copy", { exact: true }).click();
  await desk.getByText("2 of 2 done").waitFor();
  await desk.getByText("Close", { exact: true }).click();
  await panel.locator(".reply-actions summary").first().click();
  await panel
    .locator(".assistant button:text-is('Retry with model')")
    .first()
    .click();
  await panel.waitForSelector('textarea[aria-label="New conversation draft"]');
  await panel.click("#cancel");
  console.log(
    "Pass: workspace, folder, pin, forms, task dashboard and model retry review",
  );
  await panel.fill("#ask", "Discard this draft");
  await panel.click("#more");
  await panel.click("#settings");
  await panel.click("text=Add account");
  await panel.click("#ok");
  await panel.click("#back");
  await panel.waitForSelector("#ask");
  assert.equal(await panel.inputValue("#ask"), "");
  const other = createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    if (req.url === "/.well-known/t3/environment")
      return res.end(
        JSON.stringify({
          environmentId: "other",
          label: "Other",
          serverVersion: "test",
          orchestrationProtocolVersion: 2,
        }),
      );
    if (req.url === "/oauth/token")
      return res.end(
        JSON.stringify({
          access_token: "second",
          token_type: "Bearer",
          expires_in: 3600,
          scope: "orchestration:read orchestration:operate",
        }),
      );
    if (req.headers.authorization !== "Bearer second") {
      res.writeHead(403);
      return res.end();
    }
    res.end(
      JSON.stringify({
        projects: [{ id: "other", title: "Private" }],
        threads: [],
      }),
    );
  });
  other.listen(0, "127.0.0.1");
  await once(other, "listening");
  try {
    await panel.click("#more");
    await panel.click("#settings");
    await panel.click("text=Add account");
    await panel.fill("#nickname", "Personal");
    await panel.check("#remember");
    await panel.locator("#link").evaluate(
      (el, url) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData(
          "text/plain",
          "Pairing URL: " + url + "\nToken: fixture",
        );
        el.dispatchEvent(
          new ClipboardEvent("paste", {
            clipboardData,
            bubbles: true,
            cancelable: true,
          }),
        );
      },
      "http://127.0.0.1:" + other.address().port + "/pair#token=fixture",
    );
    await panel.waitForSelector("#accounts");
    await panel.waitForFunction(
      () => document.querySelector("#project").value === "other",
    );
    assert.equal(await panel.inputValue("#thread"), "");
    await panel.click("#add");
    await panel.click("#prompts");
    assert.doesNotMatch(
      await panel.innerText("#detail"),
      /Private work shortcut/,
    );
    await panel.click("#cancel");
    await panel.fill("#ask", "Draft for personal only");
    await panel.selectOption("#accounts", { label: "Test T3" });
    await panel.click("#cancel");
    assert.equal(await panel.inputValue("#project"), "other");
    await panel.selectOption("#accounts", { label: "Test T3" });
    await panel.click("#ok");
    await panel.waitForSelector(".assistant");
    assert.equal(await panel.inputValue("#thread"), firstThread);
    assert.equal(await panel.inputValue("#ask"), "");
    await panel.click("#add");
    await panel.click("#prompts");
    assert.match(await panel.innerText("#detail"), /Private work shortcut/);
    await panel.click("#cancel");
    await panel.selectOption("#accounts", { label: "Personal" });
    await panel.waitForFunction(
      () => document.querySelector("#project").value === "other",
    );
    await panel.click("#more");
    await panel.click("#settings");
    await panel.click("#ok");
    await panel.waitForSelector("#dialogTitle:has-text('Disconnect')");
    await panel.click("#ok");
    await panel.waitForSelector(".assistant");
    assert.equal(await panel.isVisible("#accounts"), false);
    console.log(
      "Pass: paste, second server, draft cancellation, switch, prompts, thread restoration, disconnect one account",
    );
  } finally {
    other.closeAllConnections();
    other.close();
  }
  await panel.click("#more");
  await panel.click("#settings");
  await panel.click("#ok");
  await panel.waitForSelector("#dialogTitle:has-text('Disconnect')");
  await panel.click("#ok");
  await panel.waitForSelector("#setup");
  assert.equal(
    await ctx
      .serviceWorkers()[0]
      .evaluate(async () =>
        Object.keys(await chrome.storage.session.get(null)).some((key) =>
          key.startsWith("tea-chat:"),
        ),
      ),
    false,
  );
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
