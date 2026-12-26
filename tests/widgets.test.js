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

import { requestFormat, stripFormat } from "../extension/chat.js";
import { documentFor } from "../scripts/render-chat.js";
import { Script } from "node:vm";
test("all Tea views preserve the question and skip rendering requests on attached material", () => {
  for (const mode of ["jobs", "plan", "cards", "timeline"]) {
    for (const attached of [true, false]) {
      const suffix = requestFormat(mode, attached);
      assert.equal(suffix.includes("html_render"), !attached);
      assert.equal(stripFormat("Question" + suffix), "Question");
    }
  }
});
test("T3 renderer packages inert reply data and runs without module imports", () => {
  const html = documentFor(table + "\n</script><img onerror=alert(1)>");
  assert.equal(html.includes("<img"), false);
  assert.equal(html.match(/<\/script>/g).length, 1);
  new Script(html.split("<script>")[1].split("</script>")[0]);
  assert.throws(() => documentFor("x".repeat(100001)));
});
import { utcDate } from "../extension/chat.js";
import { mergeLines } from "../extension/workspace.js";
import { remapWidgets, boardLayout } from "../extension/layout.mjs";
test("UTC dates reject rollover and invalid time", () => {
  assert.ok(Number.isNaN(utcDate("2027-02-30T10:00:00Z")));
  assert.ok(Number.isNaN(utcDate("2028-02-29T24:00:00Z")));
  assert.ok(Number.isFinite(utcDate("2028-02-29T10:00:00Z")));
});
test("match job IDs across reordering plus inserted widgets without guessing duplicate names", () => {
  const head = "|Role|ID|\n|---|---|\n",
    a = head + "|One|123|\n|Two|456|",
    b = "- [ ] Next\n\n" + head + "|New|789|\n|Changed|456|\n|One|123|";
  const state = {
    0: { selected: 0, stages: { 1: "Interview" }, saved: [0, 1] },
  };
  assert.deepEqual(remapWidgets(a, b, state), {
    1: { selected: 2, stages: { 1: "Interview" }, saved: [2, 1] },
  });
  assert.deepEqual(remapWidgets(a, a, state), state);
  assert.deepEqual(remapWidgets(a, head + "|One|123|\n|Two|123|", state), {
    0: { stages: {}, saved: [] },
  });
  assert.equal(boardLayout("```\n- [ ] code\n```\n" + b).length, 2);
  assert.deepEqual(
    remapWidgets("- [ ] A\n- [ ] B", "- [ ] B\n- [x] C\n- [ ] A", {
      0: { checked: [true, false] },
    }),
    { 0: { checked: [false, true, true] } },
  );
});
test("merge distinct edits and require a choice for overlap", () => {
  assert.deepEqual(mergeLines("a\nb", "A\nb", "a\nB"), ["A", "B"]);
  assert.deepEqual(mergeLines("A", "B", "C"), [{ mine: "B", theirs: "C" }]);
});
test("a shared board renders even over 1500 lines", () =>
  assert.ok(documentFor("x\n".repeat(1501), {}, { id: "test", revision: 1 })));
import { mergeChoices } from "../extension/workspace.js";
test("independent concurrent edits combine and simultaneous stage changes require review", () => {
  assert.deepEqual(
    mergeChoices(
      { 0: { saved: [], checked: [false, false] } },
      { 0: { saved: [0], checked: [true, false] } },
      { 0: { saved: [1], checked: [false, true] } },
    ),
    { 0: { saved: [0, 1], checked: [true, true] } },
  );
  assert.throws(() =>
    mergeChoices(
      {},
      { 0: { stages: { 1: "Applied" } } },
      { 0: { stages: { 1: "Closed" } } },
    ),
  );
});
import { boardCheckpoint, threadTransfer } from "../extension/layout.mjs";
test("thread checkpoints preserve choices and reject private data, prose and malformed updates", () => {
  const body = "- [ ] One\n- [ ] Two";
  const widgets = { 0: { checked: [true, false] } };
  const sent = boardCheckpoint(body, widgets);
  assert.deepEqual(threadTransfer(sent), {
    format: "tea-board",
    body,
    widgets,
  });
  assert.equal(threadTransfer("Example: " + sent), undefined);
  assert.throws(() => boardCheckpoint(body, { 0: { prices: [1] } }));
  assert.equal(threadTransfer(sent + " bytes"), undefined);
  const request =
    "Apply these Tea widget choices only if the board revision still matches. ";
  assert.deepEqual(
    threadTransfer(
      request +
        JSON.stringify({
          id: "a",
          revision: 1,
          state: JSON.stringify(widgets),
        }),
    ),
    { format: "tea-choices", id: "a", revision: 1, widgets },
  );
});
import { readFileSync } from "node:fs";
test("comparison widget sorting and table toggle respect active filter", () => {
  const src = readFileSync(new URL("../extension/widgets.js", import.meta.url), "utf8");
  const plotStart = src.indexOf("function plot(restore = false)");
  assert.ok(plotStart > 0);
  const plotBlock = src.slice(plotStart, plotStart + 900);
  assert.match(plotBlock, /!buttons\[[^\]]+\]\.hidden/);
  const toggleStart = src.indexOf('control("View table"');
  assert.ok(toggleStart > 0);
  const toggleBlock = src.slice(toggleStart, toggleStart + 300);
  assert.match(toggleBlock, /buttons\.some\(\(b\)\s*=>\s*!b\.hidden\)/);
});
