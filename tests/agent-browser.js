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
  if (req.url.startsWith("/other"))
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
      const answer = c.text.includes("Goal: Analyze stock")
        ? "Stock changed."
        : c.text.includes("Goal: Explore")
          ? [
              'TEA_STEP {"kind":"scroll","source":1,"value":"bottom"}',
              'TEA_STEP {"kind":"open","source":1,"id":"E1"}',
              "Finished research.",
            ][runs.length - 1]
          : c.text.includes("Goal: Compare")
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
  await first.evaluate(() => {
    const frame = document.createElement("iframe");
    frame.src = "/other";
    document.body.append(frame);
  });
  await first.frameLocator("iframe").locator("p").waitFor();
  await ctx.serviceWorkers()[0].evaluate(async () => {
    const tabIds = (await chrome.tabs.query({}))
      .filter((t) => t.url?.startsWith("http://127.0.0.1:"))
      .map((t) => t.id);
    await chrome.tabs.group({ tabIds });
  });
  await click("Compare open tabs");
  assert.match(
    await panel.getByPlaceholder("What should Tea do?").inputValue(),
    /Compare the selected tabs/,
  );
  assert.equal(commands.length, 0);
  await close();
  await panel.fill("#ask", "@Chrome Compare reports");
  await panel.click("#send");
  await panel.getByPlaceholder("Filter tabs by title or site").fill("Other");
  assert.equal(
    await panel.getByLabel("Select First report").isVisible(),
    false,
  );
  await click("Select group 1 (2)");
  assert.equal(await panel.getByLabel("Select Other report").isChecked(), true);
  await panel.getByLabel("Include embedded pages").check();
  await click("Review plan");
  assert.match(
    await panel.getByLabel("Source 1", { exact: true }).inputValue(),
    /Embedded source.*Other report/,
  );
  await click("Edit plan");
  await panel.getByLabel("Include embedded pages").uncheck();
  await click("Review plan");
  assert.equal(commands.length, 0);
  await click("Approve plan");
  await panel.waitForSelector("#tasks:has-text('Task progress')");
  await close();
  await panel.reload();
  await panel.waitForSelector("#empty");
  await panel.waitForSelector('#taskLauncher:text-is("Tasks")', {
    state: "attached",
    timeout: 13000,
  });
  await panel.click("#add");
  await panel.click("#taskLauncher");
  await click("done · Compare reports");
  assert.match(await panel.innerText("#tasks"), /price is 36/);
  assert.equal(commands.length, 3);
  assert.doesNotMatch(commands[1].text, /PRIVATE|Old text|Price: 36/);
  assert.match(commands[2].text, /Price: 36/);
  await close();
  await panel.click("#add");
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
  assert.match(
    await panel.getAttribute("#tasks a:has-text('Open in T3')", "href"),
    /^https:\/\/app\.t3\.codes\/threads\//,
  );
  await click("Open conversation");
  await panel.waitForSelector("#messages .assistant");
  await panel.click("#add");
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
  await panel.click("#add");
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
  await panel.click("#add");
  await panel.click("#taskLauncher");
  await click("T3 request · Check stock");
  await click("Dismiss");
  await panel
    .locator("#tasks")
    .getByRole("button", { name: "Schedules", exact: true })
    .click();
  await panel.getByPlaceholder("Report goal").fill("Stock report");
  await panel.getByLabel("Select Other report").check();
  await click("Schedule local report");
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
  await panel.click("#add");
  await panel.click("#taskLauncher");
  await click("Scheduled report · Stock report");
  await click("Copy report to unsent draft");
  assert.match(await panel.inputValue("#ask"), /Stock: 22/);
  assert.match(await panel.inputValue("#ask"), /Price: 36/);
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
  await panel.click("#add");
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
    await panel.click("#add");
    await panel.click("#taskLauncher");
    await panel
      .locator("#tasks")
      .getByRole("button", { name: "Page ideas", exact: true })
      .click();
    await click(name);
  };
  await ideas("Read a PDF");
  const data = await second.pdf();
  await panel.getByLabel("Choose PDF").setInputFiles({
    name: "report.pdf",
    mimeType: "application/pdf",
    buffer: data,
  });
  await panel.waitForFunction(() =>
    document
      .querySelector('[placeholder="PDF excerpt"]')
      ?.value.includes("Price: 36"),
  );
  await click("Add PDF excerpt to draft");
  assert.match(await panel.inputValue("#ask"), /PDF page 1/);
  await panel.fill("#ask", "");
  await first.evaluate(() => document.querySelector("iframe").remove());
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
  await panel.click("#add");
  await panel.click("#taskLauncher");
  await panel.waitForSelector('#tasks:has-text("blocked ·")');
  await close();
  assert.equal(
    await first.evaluate(() => Number(document.body.dataset.saves)),
    1,
  );
  await panel.click("#add");
  await panel.click("#taskLauncher");
  await panel
    .locator("#tasks")
    .getByRole("button", { name: "Schedules", exact: true })
    .click();
  await panel.getByPlaceholder("Report goal").fill("Analyze stock");
  await click("Review numeric monitoring");
  await panel.getByLabel("Track Stock").check();
  await click("Start numeric monitoring");
  await panel.waitForSelector('#tasks:has-text("1 T3 turns left")');
  await click("Pause schedule");
  await click("Resume schedule");
  await panel.waitForSelector('#tasks:has-text("Pause schedule")');
  await close();
  await first.evaluate(
    () => (document.querySelector("p").textContent = "Stock: 31"),
  );
  const beforeMetric = commands.length;
  await ctx.serviceWorkers()[0].evaluate(async () => {
    const [key, item] = Object.entries(
      await chrome.storage.session.get(null),
    ).find(([k, v]) => k.startsWith("tea-later:") && v.automation);
    await chrome.storage.session.set({ [key]: { ...item, when: Date.now() } });
    await chrome.alarms.create(key, { when: Date.now() + 100 });
  });
  await panel.click("#add");
  await panel.click("#taskLauncher");
  await panel.waitForSelector(
    '#tasks:has-text("running · Analyze stock"), #tasks:has-text("done · Analyze stock"), #tasks:has-text("blocked · Analyze stock")',
  );
  assert.equal(commands.length, beforeMetric + 2);
  const packet = commands.at(-1).text;
  assert.match(packet, /Stock/);
  assert.match(packet, /31/);
  assert.doesNotMatch(packet, /PRIVATE|London|Saved|First report|ID-1/);
  await panel.waitForSelector('#tasks:has-text("done · Analyze stock")');
  await close();
  await first.evaluate(() =>
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div style="height:2400px"></div><a href="/other?page=4&query=localonly">More results</a>',
    ),
  );
  await panel.click("#add");
  await panel.click("#taskLauncher");
  await click("New task");
  await panel.getByPlaceholder("What should Tea do?").fill("Explore results");
  await panel.getByLabel("Allow reviewed actions").check();
  await panel.getByLabel("Current viewport only").check();
  await click("Review plan");
  assert.doesNotMatch(
    await panel.getByLabel("Source 1", { exact: true }).inputValue(),
    /More results/,
  );
  await click("Approve plan");
  await click("Approve scroll");
  await click("Review updated page");
  assert.match(
    await panel.getByPlaceholder("Fresh evidence").inputValue(),
    /More results/,
  );
  await click("Share and continue");
  const nextPage = ctx.waitForEvent("page", { timeout: 10000 });
  await click("Approve open");
  await panel.waitForSelector('#tasks:has-text("Opened an inactive tab")');
  await panel.waitForFunction(() =>
    document.querySelector("#tasks").innerText.includes("Review updated page"),
  );
  const opened = await nextPage;
  await opened.waitForSelector("p");
  assert.match(opened.url(), /page=4&query=localonly/);
  await click("Review updated page");
  await click("Share and continue");
  await panel.waitForSelector('#tasks:has-text("Finished research.")');
  assert.doesNotMatch(JSON.stringify(commands), /localonly/);
  await panel.locator("#tasks summary").filter({ hasText: "[2]" }).click();
  panel.once("dialog", (d) => d.accept());
  const closed = opened.waitForEvent("close", { timeout: 5000 });
  await click("Review closing this tab");
  await closed;
  assert.equal(first.isClosed(), false);
  await click("Run again");
  assert.equal(
    await panel.getByPlaceholder("What should Tea do?").inputValue(),
    "Explore results",
  );
  assert.equal(
    await panel.getByLabel("Allow reviewed actions").isChecked(),
    false,
  );
  await panel.getByPlaceholder("What should Tea do?").fill("Do not click");
  await panel.getByLabel("Allow reviewed actions").check();
  await panel.getByLabel("Time limit").selectOption("5");
  await click("Review plan");
  await panel
    .locator("#tasks summary")
    .filter({ hasText: "Limit actions and tabs" })
    .click();
  await panel.getByLabel("Click controls").uncheck();
  await click("Approve plan");
  await panel.waitForSelector('#tasks:has-text("Outside this plan")');
  assert.equal(
    await panel.getByRole("button", { name: "Approve click" }).count(),
    0,
  );
  assert.equal(await first.evaluate(() => document.body.dataset.saves), "1");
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
