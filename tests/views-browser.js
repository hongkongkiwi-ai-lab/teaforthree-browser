import { threadTransfer } from "../extension/layout.mjs";
import { launch } from "./live.js";
import { documentFor } from "../scripts/render-chat.js";
import assert from "node:assert/strict";
const { ctx } = await launch();
try {
  const p = await ctx.newPage();
  p.setDefaultTimeout(3500);
  await p.setViewportSize({ width: 320, height: 700 });
  const errors = [],
    requests = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => requests.push(r.url()));
  async function view(headers, first, second) {
    const h = headers.split("|");
    await p.setContent(
      documentFor(
        [
          "|" + headers + "|",
          "|" + h.map(() => "---").join("|") + "|",
          "|" + first + "|",
          "|" + second + "|",
        ].join("\n"),
      ),
    );
    await p.waitForSelector("main section");
    assert.ok(
      await p.evaluate(() => document.documentElement.scrollWidth <= 320),
      headers,
    );
  }
  await p.setContent(
    documentFor(
      "| Role and company | Salary |\n|---|---|\n| A | 32 |\n| B | 44 |",
      {
        0: {
          saved: [0],
          stages: { 0: "Interview", 1: "</script><script>throw 1</script>" },
        },
      },
    ),
  );
  assert.match(await p.innerText("main"), /Shortlist · 1/);
  assert.match(await p.innerText("main"), /Interview/);
  await p.setContent(
    documentFor("- [ ] Item", {}, { id: "sample", revision: 3 }),
  );
  await p.getByRole("checkbox").check();
  await p.getByText("Draft board checkpoint").click();
  assert.deepEqual(
    threadTransfer(await p.inputValue("body > label textarea")).widgets,
    { 0: { checked: [true] } },
  );
  await p.getByText("Draft changes for Tea").click();
  const draft = await p.inputValue("textarea");
  assert.deepEqual(JSON.parse(draft.slice(draft.indexOf("{"))), {
    id: "sample",
    revision: 3,
    state: JSON.stringify({ 0: { checked: [true] } }),
  });
  await view("Role and company|Salary", "A|32", "B|44");
  await p.getByLabel("Application stage").selectOption("Interview");
  await p.getByText("Shortlist", { exact: true }).click();
  await p.getByText("Draft shortlist for T3").click();
  assert.match(await p.inputValue("textarea"), /Interview/);
  await view(
    "Product|Price|Shop|Source",
    "Camera|100|A|[1]",
    "Watch|120|B|[2]",
  );
  await p.getByText("Record price").click();
  assert.match(await p.innerText("main"), /Price history · 1/);
  await view(
    "Place|Day|Cost|Notes",
    "Hong Kong|Today|50|Check in",
    "Kowloon|Friday|10|Walk",
  );
  assert.match(
    await p.locator("main a").first().getAttribute("href"),
    /maps\/search/,
  );
  await view(
    "Event|Start UTC|End UTC|Location",
    "Meet|2026-10-12T10:00Z|2026-10-12T11:00Z|Home",
    "Call|Unknown|Unknown|TBC",
  );
  assert.equal(await p.getByText("Save calendar event").count(), 1);
  await view(
    "To|Subject|Body",
    "first@example.org|Report|Hello",
    "second@example.org|Review|Hi",
  );
  await p.getByText("Review in draft").first().click();
  assert.match(await p.inputValue("body > label textarea"), /Report/);
  await view(
    "Title|Media|URL",
    "Local|audio|https://example.com/file",
    "Test|image|https://example.com/pic",
  );
  assert.equal(await p.locator("audio,img").count(), 0);
  await view(
    "Claim|Evidence|Source",
    "Example|Sample|https://example.org",
    "Bad|Test|javascript:alert(1)",
  );
  assert.equal(await p.locator("main a").count(), 1);
  await view("Category|Value|Group", "A|2|One", "B|4|One");
  await p.getByText("Totals by group").click();
  assert.match(await p.innerText("main"), /One · 6/);
  await view(
    "Card|Lane|Owner|Due",
    "One|To do|A|Today",
    "Two|Blocked|B|Tomorrow",
  );
  await p.getByLabel("Move One").selectOption("Done");
  await p.getByText("Done · 1").waitFor();
  await p.getByText("Expand view").click();
  await p.getByText("Return to chat").click();
  await view("Item|Quantity|Unit price", "A|2|3", "B|4|5");
  await p.getByLabel("Quantity 1").fill("3");
  assert.match(await p.innerText("main"), /Total · 29/);
  await view("Option|Impact|Ease|Confidence", "A|10|1|1", "B|1|10|10");
  await p.getByLabel("Impact weight").fill("5");
  assert.match(await p.innerText("main"), /Highest score · A/);
  await view("Section|Text", "Hello|Intro", "End|Bye");
  await p.getByLabel("Hello").fill("Edited");
  await p.getByText("Review edits").click();
  assert.match(await p.inputValue("body > label textarea"), /Edited/);
  await view("Section|Before|After", "A|Before|After", "B|C|D");
  await p.getByLabel("Choose A").selectOption("new");
  await p.getByText("Review edits").click();
  assert.match(await p.inputValue("body > label textarea"), /After/);
  await view(
    "Topic|Evidence|Source",
    "A|Fact|https://example.org",
    "B|Claim|Unknown",
  );
  await view(
    "File|Description|URL",
    "A|File|https://example.org",
    "B|Doc|Unknown",
  );
  await view("Step|Status|Owner|Due", "A|Open|B|Now", "B|Done|C|Later");
  await view("Label|Value", "Books|3", "Toys|1");
  await p.getByLabel("Chart type").selectOption("Line");
  assert.equal(await p.locator("svg polyline").count(), 1);
  await p.getByLabel("Chart type").selectOption("Share");
  assert.match(await p.innerText("main"), /75.0%/);
  await p.setContent(
    documentFor(
      "| Field | Type | Options |\n|---|---|---|\n| A | text | |\n| B | text | |",
      {},
      { id: "sample", revision: 1 },
    ),
  );
  await p.getByPlaceholder("A", { exact: true }).fill("private");
  await p.getByText("Draft changes for Tea").click();
  assert.doesNotMatch(await p.inputValue("body > label textarea"), /private/);
  await p.setContent(
    documentFor("Equation $x^2$\n```flow\nReview --> Decide\n```"),
  );
  assert.equal(await p.locator("msup").count(), 1);
  assert.equal(await p.locator(".tea-flow b").count(), 2);
  await p.setContent(
    documentFor(Array.from({ length: 1500 }, (_, i) => "Step " + i).join("\n")),
  );
  assert.match(await p.innerText("main"), /Step 1499/);
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  console.log(
    "Pass: T3 widget formats and private field isolation at 320px without background network requests.",
  );
} finally {
  await ctx.close();
}
