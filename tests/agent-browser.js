import { launch } from "./live.js";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { once } from "node:events";
const commands = [],
  errors = [];
let thread,
  runs = [],
  messages = [];
const server = createServer((req, res) => {
  const json = (body) => {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(body));
  };
  if (req.url === "/first")
    return res.end(
      "<!doctype html><title>First report</title><main><p>Stock: 22</p><button onclick=\"this.textContent='Saved';document.body.dataset.saves=Number(document.body.dataset.saves||0)+1\">Save</button><div contenteditable>Old text</div><div hidden>PRIVATE</div></main>",
    );
  if (req.url === "/other")
    return res.end(
      "<!doctype html><title>Other report</title><p>Price: 36</p>",
    );
  if (req.url === "/.well-known/t3/environment")
    return json({
      orchestrationProtocolVersion: 2,
      label: "Agent",
      environmentId: "local",
      serverVersion: "test",
    });
  if (req.url === "/oauth/token")
    return json({
      token_type: "Bearer",
      access_token: "fixture",
      expires_in: 3600,
      scope: "orchestration:read orchestration:operate",
    });
  if (req.url === "/api/auth/websocket-ticket")
    return json({ ticket: "fixture" });
  if (req.url === "/api/orchestration/shell")
    return json({
      projects: [
        {
          id: "example",
          title: "Example",
          defaultModelSelection: { instanceId: "codex", model: "fixture" },
        },
      ],
      threads: thread ? [thread] : [],
    });
  if (req.url.endsWith("/bounded"))
    return json({ projection: { thread, messages, runs } });
  res.writeHead(404);
  res.end();
});
const ws = new WebSocketServer({ server });
ws.on("connection", (s) =>
  s.on("message", (data) => {
    const { payload: c } = JSON.parse(data);
    commands.push(c);
    if (c.type === "thread.create") {
      thread = { ...c, id: c.threadId };
      runs = [];
      messages = [];
    }
    if (c.type === "message.dispatch") {
      const id = crypto.randomUUID();
      runs.push({
        id,
        userMessageId: c.messageId,
        ordinal: runs.length + 1,
        status: "completed",
      });
      const answer = c.text.includes("Goal: Compare")
        ? runs.length === 1
          ? 'TEA_STEP {"kind":"read","source":2}'
          : "The price is 36 [2]."
        : runs.length === 1
          ? 'TEA_STEP {"kind":"click","source":1,"id":"E1"}'
          : "I can see Saved [1].";
      messages.push(
        { id: c.messageId, role: "user", text: c.text, runId: id },
        { role: "assistant", runId: id, text: answer },
      );
    }
    s.send(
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
  panel.on("pageerror", (e) => errors.push(e.message));
  panel.setDefaultTimeout(8000);
  await panel.setViewportSize({ width: 370, height: 760 });
  await panel.fill("#link", base + "/pair#token=fixture");
  await panel.click("#connect button");
  await panel.waitForSelector("#empty");
  const first = await ctx.newPage();
  await first.goto(base + "/first");
  const second = await ctx.newPage();
  await second.goto(base + "/other");
  await first.bringToFront();
  const click = (name) =>
    panel.getByRole("button", { name, exact: true }).click();
  const close = () =>
    panel.locator("#tasks").getByRole("button", { name: "Close" }).click();
  await panel.fill("#ask", "@browser Compare reports");
  await panel.click("#send");
  await panel.getByLabel("Select Other report").check();
  await click("Review plan");
  assert.equal(commands.length, 0);
  await click("Approve plan");
  await panel.waitForSelector("#tasks:has-text('Task progress')");
  await close();
  await panel.reload();
  await panel.waitForSelector("#empty");
  await panel.waitForSelector('#taskLauncher:text-is("Tasks")', {
    timeout: 13000,
  });
  await panel.click("#taskLauncher");
  await click("done · Compare reports");
  assert.match(await panel.innerText("#tasks"), /price is 36/);
  assert.equal(commands.length, 3);
  assert.doesNotMatch(commands[1].text, /PRIVATE|Old text|Price: 36/);
  assert.match(commands[2].text, /Price: 36/);
  await close();
  await panel.click("#taskLauncher");
  await click("New task");
  await panel.getByPlaceholder("What should Tea do?").fill("Save report");
  await panel.getByLabel("Allow reviewed actions").check();
  await click("Review plan");
  await click("Approve plan");
  await panel.waitForSelector('#tasks:has-text("Approve click")');
  assert.equal(await first.innerText("button"), "Save");
  await click("Pause");
  await click("Resume");
  await click("Approve click");
  await panel.waitForSelector('#tasks:has-text("Review updated page")');
  assert.equal(await first.innerText("button"), "Saved");
  await click("Review updated page");
  await click("Share and continue");
  await panel.waitForSelector('#tasks:has-text("I can see Saved")');
  assert.equal(
    await first.evaluate(() => Number(document.body.dataset.saves)),
    1,
  );
  await click("Open conversation");
  await panel.waitForSelector("#messages .assistant");
  await panel.click("#taskLauncher");
  await click("T3 bridge");
  await panel.getByLabel("Bind current tab").check();
  await panel.locator('#tasks button:text("Listen to")').click();
  await panel.waitForSelector('#tasks:has-text("Check now")');
  messages.push({
    role: "user",
    id: "manual",
    text: "@browser Check the second report",
  });
  messages.push({
    role: "assistant",
    id: "remote",
    text: "TEA_REQUEST Check stock",
  });
  await click("Check now");
  await panel.waitForSelector('#tasks:has-text("T3 request")');
  await close();
  await panel.click("#taskLauncher");
  await click("T3 request · Check stock");
  assert.match(await panel.innerText("#tasks"), /Proposed by an agent/);
  await second.bringToFront();
  await click("Review in task planner");
  assert.equal(await panel.getByLabel("Select First report").isChecked(), true);
  assert.equal(
    await panel.getByLabel("Select First report").isDisabled(),
    true,
  );
  assert.equal(
    await panel.getByLabel("Select Other report").isChecked(),
    false,
  );
  await close();
  await first.bringToFront();
  await panel.click("#taskLauncher");
  await click("T3 request · Check stock");
  await click("Dismiss");
  await panel
    .locator("#tasks")
    .getByRole("button", { name: "Schedules", exact: true })
    .click();
  await panel.getByPlaceholder("Report goal").fill("Stock report");
  await click("Schedule this tab");
  await panel.waitForSelector('#tasks:has-text("Stock report")');
  await close();
  const countBefore = commands.length;
  await ctx.serviceWorkers()[0].evaluate(async () => {
    const [key, item] = Object.entries(
      await chrome.storage.session.get(null),
    ).find(([k]) => k.startsWith("tea-later:"));
    await chrome.storage.session.set({ [key]: { ...item, when: Date.now() } });
    await chrome.alarms.create(key, { when: Date.now() + 100 });
  });
  await panel.click("#taskLauncher");
  await click("Scheduled report · Stock report");
  await click("Copy report to unsent draft");
  assert.match(await panel.inputValue("#ask"), /Stock: 22/);
  assert.equal(commands.length, countBefore);
  await panel.fill("#ask", "");
  await first.evaluate(() => {
    const range = new Range();
    range.selectNodeContents(
      document.querySelector("[contenteditable]").firstChild,
    );
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  });
  await panel.click("#taskLauncher");
  await click("Rewrite");
  await click("Use selected text");
  await click("Edit locally");
  await panel.getByPlaceholder("Replacement text").fill("New text");
  await click("Replace selection");
  await panel.waitForSelector('#tasks:has-text("Undo replacement")');
  assert.equal(await first.innerText("[contenteditable]"), "New text");
  await click("Undo replacement");
  await first.waitForFunction(
    () => document.querySelector("[contenteditable]").innerText === "Old text",
  );
  await close();
  await first.evaluate(() =>
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div role="grid"><div role="row"><div role="gridcell" aria-selected="true" contenteditable style="height:24px"></div><div role="gridcell" contenteditable style="height:24px"></div></div></div><p>ID-1</p><label>City<input type="text"></label>',
    ),
  );
  const ideas = async (name) => {
    await panel.click("#taskLauncher");
    await panel
      .locator("#tasks")
      .getByRole("button", { name: "Page ideas", exact: true })
      .click();
    await click(name);
  };
  await ideas("Select page elements");
  await first.waitForSelector("[data-tea-region]");
  await first.mouse.move(1, 1);
  await first.mouse.down();
  await first.mouse.move(350, 250);
  await first.mouse.up();
  const elements = await panel
    .getByPlaceholder("Selected elements")
    .inputValue();
  assert.match(elements, /Stock: 22/);
  assert.match(elements, /Saved/);
  assert.doesNotMatch(elements, /Old text|PRIVATE/);
  await close();
  await ideas("Spreadsheet range");
  await panel.getByPlaceholder("Tab-separated values").fill("First\tSecond");
  await click("Preview range");
  await click("Write empty cells");
  await panel.waitForSelector('#tasks:has-text("2/2 cells")');
  assert.deepEqual(await first.locator("[role=gridcell]").allTextContents(), [
    "First",
    "Second",
  ]);
  await close();
  await ideas("Work with records");
  await panel
    .getByPlaceholder("CSV with header row")
    .fill("ID,City\nID-1,London");
  await click("Review rows");
  await click("1 · ID-1 · Ready");
  await click("Apply matched fields");
  await first.waitForFunction(
    () => document.querySelector("input").value === "London",
  );
  await close();
  await ctx.serviceWorkers()[0].evaluate(async () => {
    const k = "tea-task:recovery";
    const job = Object.entries(await chrome.storage.session.get(null)).find(
      ([key]) => key.startsWith("tea-task:"),
    )[1];
    await chrome.storage.session.set({
      [k]: { ...job, id: "recovery", status: "applying" },
    });
    await chrome.alarms.create(k, { when: Date.now() + 100 });
  });
  await panel.click("#taskLauncher");
  await panel.waitForSelector('#tasks:has-text("blocked ·")');
  await close();
  assert.equal(
    await first.evaluate(() => Number(document.body.dataset.saves)),
    1,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Pass: background multi-source task across panel reload, manual approval, pause, verified follow-up, T3 request and rich edit undo.",
  );
} catch (e) {
  console.error(
    (await panel.innerText("body")).slice(-1200),
    errors,
    commands.map((c) => c.type),
  );
  throw e;
} finally {
  await ctx.close();
  ws.close();
  server.close();
}
