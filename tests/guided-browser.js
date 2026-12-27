import assert from "node:assert/strict";
export async function guidedChecks(panel, page) {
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
  await panel.fill(
    "#ask",
    "hey can you goto linked in and search for jobs for me",
  );
  await panel.click("#send");
  await panel.waitForSelector(
    "dialog[open] input[placeholder='Role or keywords']",
  );
  assert.equal(await panel.isDisabled("#ok"), true);
  await panel.click("#cancel");
  await panel.fill("#ask", "");
  await tools("Diagnostics");
  await click("Watch errors for 60 seconds");
  await panel.waitForSelector("#notice:has-text('Monitoring started')");
  await page.evaluate(() => {
    const b = document.createElement("button");
    b.id = "test-diag";
    b.setAttribute(
      "onclick",
      "console.error('sample problem');console.error('Authorization: Bearer secret_fixture_123');fetch('/missing')",
    );
    document.body.append(b);
    b.click();
    b.remove();
  });
  await panel
    .locator("#studio")
    .getByRole("button", { name: "Refresh", exact: true })
    .click();
  const diag = panel.getByPlaceholder("Review diagnostic data");
  await panel.waitForFunction(() =>
    document
      .querySelector("#studio textarea")
      ?.value.includes("sample problem"),
  );
  if (!(await diag.inputValue()).includes('"fetch"'))
    await panel
      .locator("#studio")
      .getByRole("button", { name: "Refresh", exact: true })
      .click();
  await panel.waitForFunction(() =>
    document.querySelector("#studio textarea")?.value.includes('"fetch"'),
  );
  assert.doesNotMatch(await diag.inputValue(), /secret_fixture_123/);
  assert.match(await diag.inputValue(), /sensitive error omitted/);
  await click("Stop and clear");
  await panel.waitForSelector('#notice:has-text("Stopped monitoring")');
  assert.equal(await diag.inputValue(), "");
  await close();
  await tools("Site access");
  await panel.getByLabel("Site rule").selectOption("blocked");
  await click("Save site rule");
  await panel.waitForSelector("#notice:has-text('saved')");
  await close();
  await panel.click("#attach");
  await panel.waitForSelector("#error:has-text('restricts')");
  await tools("Site access");
  await panel.getByLabel("Site rule").selectOption("review");
  await click("Save site rule");
  await panel.waitForSelector("#notice:has-text('saved')");
  await close();
  await tools("Record or replay");
  panel.once("dialog", (d) => d.accept());
  await click("Record clicks and field names");
  await panel.waitForSelector("#studioActivity");
  await page.fill("input:first-of-type", "Private example");
  await page.click("button");
  await click("● Recording");
  await click("Finish recording");
  await panel.getByPlaceholder("Workflow name").fill("Fresh inputs");
  assert.doesNotMatch(await panel.innerText("#studio"), /Private example/);
  await click("Save workflow");
  await click("Fresh inputs · 2 steps");
  await page.fill("input:first-of-type", "");
  await page.evaluate(
    () => (document.querySelector("button").textContent = "Save"),
  );
  await panel.getByPlaceholder("Value for Name").fill("New example");
  await click("Start reviewed replay");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await panel.waitForSelector("#studio", { state: "hidden" });
  await click("● Workflow");
  await click("Resume workflow");
  await click("Fill this field");
  await click("Yes, continue");
  assert.equal(await page.inputValue("input:first-of-type"), "New example");
  await panel.waitForSelector("#studio:has-text('Apply this click')");
  await page.getByRole("button", { name: "Take over", exact: true }).click();
  await panel.waitForSelector("#studio:has-text('You have control')");
  assert.equal(await page.innerText("body > button"), "Save");
  await page.fill("input:first-of-type", "");
  await close();
  await panel.click("#add");
  await click("Pick");
  await page.waitForSelector("html > div");
  await page.click("p");
  await click("Fix in T3");
  await panel.getByPlaceholder("What went wrong?").fill("Wrong text");
  await panel
    .getByPlaceholder("Text the element should show")
    .fill("Corrected text");
  await click("Prepare request");
  await panel.waitForSelector(".chip");
  await tools("Check my fix");
  await panel.waitForSelector("#studio:has-text('Expected text is missing')");
  await page.evaluate(
    () => (document.querySelector("p").innerText = "Corrected text"),
  );
  await click("Check again");
  await panel.waitForSelector("#studio:has-text('Expected text is visible')");
  await page.evaluate(
    () => (document.querySelector("p").innerText = "Visible project brief"),
  );
  await close();
  await panel.fill("#ask", "");
  await panel.click(".chip button:last-child");
  console.log(
    "Pass: plain language, diagnostics, site blocking, field slots, overlay controls and fix verification.",
  );
}
