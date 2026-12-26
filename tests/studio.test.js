import { test } from "node:test";
import assert from "node:assert/strict";
import { csv, diff, regression } from "../extension/studio/workflows.js";
test("CSV guards formulas, quotes and embedded lines", () => {
  assert.equal(
    csv([["=1", " \t+2", 'a"b', "c\nd"]]),
    '"\'=1","\' \t+2","a""b","c\nd"',
  );
});
test("comparison reports added and removed lines", () => {
  assert.equal(diff("one\ntwo", "one\nthree"), "- two\n+ three");
});
test("test drafts encode labels as string literals", () => {
  const label = '"); throw 1;//';
  const script = regression({
    origin: "https://example.org",
    steps: [{ label, path: "/a", tag: "button" }],
  });
  assert.ok(script.includes(JSON.stringify(label)));
  assert.match(script, /assert.equal/);
});
import { chartValues } from "../extension/studio/workflows.js";
test("charts require numeric values and a label", () => {
  assert.deepEqual(
    chartValues(
      [
        ["City", "Count"],
        ["Tokyo", "8"],
      ],
      1,
    ),
    [{ label: "Tokyo", number: 8 }],
  );
  assert.throws(() =>
    chartValues(
      [
        ["City", "Count"],
        ["Tokyo", "=100"],
      ],
      1,
    ),
  );
});
