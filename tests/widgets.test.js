import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseTable,
  widgetPrompt,
  originalPrompt,
  sourceUrl,
} from "../extension/widgets.js";
import { compose } from "../extension/context.js";
const table =
  "| Choice | Cost | Walk |\n| --- | ---: | --- |\n| A\\|B | $1,200 | 0 min |\n| B | $210.5 | 2 min |";
test("keeps prose and escaped pipes and only ranks comparable data", () => {
  const result = parseTable("Hi\n" + table + "\nBye");
  assert.deepEqual(result.metrics, [undefined, [1200, 210.5], [0, 2]]);
  assert.equal(result.rows[0][0], "A|B");
  assert.equal(result.before, "Hi");
  assert.equal(result.after, "Bye");
  assert.equal(parseTable(table.replace("$210", "€210")).metrics[1], undefined);
  assert.equal(
    parseTable(table.replace("0 min", "unknown")).metrics[2],
    undefined,
  );
});
test("leaves examples, malformed and oversized tables alone", () => {
  for (const text of [
    "```md\n" + table + "\n```",
    table + "\n| extra |",
    table + "\n| x | x | x |".repeat(21),
  ])
    assert.equal(parseTable(text), undefined);
});
test("links need HTTPS and no embedded credentials", () => {
  for (const s of [
    "javascript:alert(1)",
    "http://example.org",
    "https://x:y@example.org",
    "data:text/html,test",
  ])
    assert.equal(sourceUrl(s), undefined);
  assert.equal(
    sourceUrl("[1](https://example.org/test)").hostname,
    "example.org",
  );
});
test("attached context retains no-tools instruction", () => {
  for (const attached of [false, true])
    assert.equal(originalPrompt(widgetPrompt("Compare", attached)), "Compare");
  const text = compose(widgetPrompt("Compare", true), [
    { controls: [], text: "sample" },
  ]);
  assert.match(text, /Do not invoke tools/);
  assert.doesNotMatch(text, /html_render/);
});
