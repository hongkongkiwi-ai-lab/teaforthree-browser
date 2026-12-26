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
import { restrict } from "../extension/rules.js";
import { safeName } from "../extension/studio/transfers.js";
test("managed rules constrain matching origins, writes and selected features", () => {
  const site = "https://example.org/page";
  assert.throws(() =>
    restrict({ BlockedOrigins: ["https://example.org"] }, site, false),
  );
  assert.throws(() => restrict({ ReadOnly: true }, site, true));
  for (const f of ["Schedules", "Diagnostics", "Transfers"])
    assert.throws(() => restrict({ ["Disable" + f]: true }, site, false, f));
  assert.doesNotThrow(() => restrict({ ReadOnly: true }, site, false));
});
test("download names stay in the Chrome download folder", () => {
  assert.equal(
    safeName("https://example.org/%2E%2E%2Freport.csv"),
    "_report.csv",
  );
});
