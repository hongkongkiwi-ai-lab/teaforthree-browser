import assert from "node:assert/strict";
export async function studioChecks(panel, page) {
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
  await tools("Full page");
  const excerpt = panel.getByPlaceholder("Review or redact text");
  assert.match(await excerpt.inputValue(), /Visible project brief/);
  assert.doesNotMatch(
    await excerpt.inputValue(),
    /Private draft|SECRET|Not for sharing/,
  );
  await excerpt.fill("Reviewed only");
  await click("Attach reviewed section");
  await panel.click(".chip button");
  assert.match(await panel.innerText("#detail"), /Reviewed only/);
  await panel.click("#cancel");
  await panel.click("#add");
  await click("Pick");
  await page.waitForSelector("html > div");
  await page.click("p");
  await panel.getByPlaceholder("Font px").fill("28");
  await click("Preview style");
  await page.waitForFunction(
    () => document.querySelector("p").style.fontSize === "28px",
  );
  await click("Undo");
  await page.waitForFunction(() => !document.querySelector("p").style.fontSize);
  await close();
  await tools("Prepare form");
  assert.doesNotMatch(await panel.innerText("#studio"), /Password/);
  await panel.getByPlaceholder("New value").fill("Alice");
  await click("Review changes");
  await page.fill("input:first-of-type", "Changed");
  await click("Apply 1 changes");
  await panel.waitForSelector('#notice:text("Form changed")');
  assert.equal(await page.inputValue("input:first-of-type"), "Changed");
  await page.fill("input:first-of-type", "");
  await close();
  await tools("Record or replay");
  panel.once("dialog", (d) => d.accept());
  await click("Record clicks");
  await panel.waitForSelector("#studioActivity");
  await page.click("button");
  await click("● Recording");
  await click("Finish recording");
  await panel.getByPlaceholder("Workflow name").fill("Sample");
  await click("Save workflow");
  await click("Sample · 1 steps");
  await page.evaluate(
    () => (document.querySelector("button").textContent = "Save"),
  );
  await click("Start reviewed replay");
  await panel.waitForSelector('#studio:has-text("Apply this click")');
  await page.evaluate(
    () => (document.querySelector("button").textContent = "Changed"),
  );
  await click("Apply this click");
  await panel.waitForSelector('#studio:has-text("Outcome uncertain")');
  assert.equal(await page.innerText("button"), "Changed");
  await page.evaluate(
    () => (document.querySelector("button").textContent = "Save"),
  );
  await close();
  await tools("Record or replay");
  await click("Sample · 1 steps");
  await click("Start reviewed replay");
  await click("Pause");
  await click("● Workflow");
  await click("Resume workflow");
  await click("Apply this click");
  await click("Yes, continue");
  assert.equal(await page.innerText("button"), "Saved");
  await page.evaluate(
    () => (document.querySelector("button").textContent = "Save"),
  );
  await close();
  await tools("Record or replay");
  await click("Sample · 1 steps");
  await click("Dry run");
  await panel.waitForSelector('#studio:has-text("Save · Ready")');
  assert.equal(await page.innerText("button"), "Save");
  await click("Back to workflows");
  await click("Sample · 1 steps");
  await click("Edit version");
  await panel.getByPlaceholder("Expected final page text").fill("Saved");
  await click("Save new version");
  await click("Sample v2 · 1 steps");
  await click("Start reviewed replay");
  await click("Apply this click");
  await click("Yes, continue");
  await panel.waitForSelector('#studio:has-text("Expected text found")');
  await close();
  await page.evaluate(
    () => (document.querySelector("button").textContent = "Save"),
  );
  await tools("Recent activity");
  assert.match(await panel.innerText("#studio"), /Confirmed by user/);
  assert.doesNotMatch(await panel.innerText("#studio"), /New example/);
  await close();
  await tools("Prepare form");
  await panel.getByPlaceholder("New value").fill("Alice");
  await click("Review changes");
  await click("Apply 1 changes");
  await panel.waitForSelector('#studio:has-text("Name: set")');
  assert.equal(await page.inputValue("input:first-of-type"), "Alice");
  await page.fill("input:first-of-type", "");
  await close();
  await page.evaluate(() => {
    const table = document.createElement("table");
    table.innerHTML =
      "<caption>Products</caption><tr><td>=1</td><td>Sample</td></tr>";
    document.body.append(table);
  });
  await tools("Tables → CSV");
  await click("Products · 1/1 rows");
  await click("Review for T3");
  assert.equal(await excerpt.inputValue(), `"'=1","Sample"`);
  await close();
  await page.evaluate(() => document.querySelector("table").remove());
  await page.evaluate(() => {
    const t = document.createElement("table");
    t.innerHTML =
      "<caption>Totals</caption><tr><th>City</th><th>Count</th></tr><tr><td>Osaka</td><td>5</td></tr>";
    document.body.append(t);
  });
  await tools("Tables → CSV");
  await click("Totals · 2/2 rows");
  await click("Chart a column");
  await click("Count");
  assert.equal(await panel.locator("#studio meter").getAttribute("value"), "5");
  await close();
  await page.evaluate(() => document.querySelector("table").remove());
  await tools("Files and exports");
  await panel.getByLabel("Choose document").setInputFiles({
    name: "notes.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("Draft text"),
  });
  await click("Insert in draft");
  assert.match(await panel.inputValue("#ask"), /Draft text/);
  await panel.fill("#ask", "");
  // Use a synthetic history dataset without requesting the real permission.
  await panel.evaluate(
    async () => {
      const descriptor = Object.getOwnPropertyDescriptor(chrome, "history");
      const { request, contains } = chrome.permissions;
      const fake = (op) => (options) =>
        options.permissions?.includes("history")
          ? Promise.resolve(true)
          : op.call(chrome.permissions, options);
      chrome.permissions.request = fake(request);
      chrome.permissions.contains = fake(contains);
      Object.defineProperty(chrome, "history", {
        configurable: true,
        value: {
          search: async () => [
            {
              title: "Report",
              url: "https://reports.example/sales?token=private#x",
              lastVisitTime: Date.now(),
            },
            {
              title: "Duplicate",
              url: "https://reports.example/sales?copy=1",
              lastVisitTime: Date.now(),
            },
            {
              title: "Forbidden",
              url: "https://blocked.example/private",
              lastVisitTime: Date.now(),
            },
          ],
        },
      });
      await chrome.storage.local.set({ "tea-site:blocked.example": "blocked" });
      window.resetHistory = async () => {
        await chrome.storage.local.remove("tea-site:blocked.example");
        if (descriptor) Object.defineProperty(chrome, "history", descriptor);
        else delete chrome.history;
        Object.assign(chrome.permissions, { request, contains });
      };
    },
    null,
    { isolatedContext: false },
  );
  await tools("History");
  await panel.getByPlaceholder("Words in title or URL").fill("report");
  await click("Search history");
  await panel.getByLabel("Include https://reports.example/sales").check();
  assert.doesNotMatch(
    await panel.innerText("#studio"),
    /Duplicate|Forbidden|token=private/,
  );
  await click("Review selected history");
  await click("Add history to draft");
  assert.match(await panel.inputValue("#ask"), /reports.example\/sales/);
  assert.doesNotMatch(await panel.inputValue("#ask"), /private|token=/);
  await panel.fill("#ask", "");
  await panel.evaluate(() => window.resetHistory(), null, {
    isolatedContext: false,
  });
  await tools("Diagnostics");
  assert.match(
    await panel.getByPlaceholder("Review diagnostic data").inputValue(),
    /brokenImages/,
  );
  await click("Accessibility checks");
  assert.match(
    await panel.getByPlaceholder("Review diagnostic data").inputValue(),
    /duplicateIds/,
  );
  await close();
  await tools("Demo GIF");
  await click("Timed demo");
  await panel.waitForSelector('#studio:has-text("without sign-in fields")');
  await close();
  await page.evaluate(
    () => (document.querySelector("input[type=password]").hidden = true),
  );
  // Headless tabs have no toolbar grant. Stub only the pixel source.
  await panel.evaluate(
    () => {
      window.captureOriginal = chrome.tabs.captureVisibleTab;
      chrome.tabs.captureVisibleTab = async () =>
        chrome.runtime.getURL("icon128.png");
    },
    null,
    { isolatedContext: false },
  );
  await tools("Demo GIF");
  await click("Timed demo");
  await click("Start timed recording");
  await panel.waitForSelector('#studio:has-text("1 captured")', {
    timeout: 6000,
  });
  await click("Pause recording");
  await click("Finish recording");
  await click("Keep recording");
  await click("Remove 1");
  await panel.evaluate(
    () => {
      chrome.tabs.captureVisibleTab = window.captureOriginal;
    },
    null,
    { isolatedContext: false },
  );
  await page.evaluate(
    () => (document.querySelector("input[type=password]").hidden = false),
  );
  await close();
  console.log(
    "Pass: extraction, redaction, picker, CSS undo, stale form, workflow replay guard and diagnostics.",
  );
}

export async function checkSlides(panel) {
  const click = (name) =>
    panel.getByRole("button", { name, exact: true }).click();
  await panel.click("#add");
  await click("Tools");
  await click("Files and exports");
  await click("Make slides");
  await panel
    .getByPlaceholder("Slide text")
    .fill("First\n<script>bad()</script>\n---\nSecond\nDone");
  const [download] = await Promise.all([
    panel.waitForEvent("download"),
    click("Save HTML slides"),
  ]);
  const { readFile } = await import("node:fs/promises");
  const html = await readFile(await download.path(), "utf8");
  assert.equal(html.match(/<section>/g).length, 2);
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!html.includes("<script>"));
  await panel
    .locator("#studio")
    .getByRole("button", { name: "Close", exact: true })
    .click();
}
