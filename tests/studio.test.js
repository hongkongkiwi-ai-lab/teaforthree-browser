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
import { readFileSync } from "node:fs";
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
  assert.equal(
    safeName("https://example.org/100%_report.pdf"),
    "100__report.pdf",
  );
  const longName = safeName(
    "https://example.org/" + "a".repeat(50) + "." + "b".repeat(94) + ".pdf",
  );
  assert.ok(longName.length > 0 && !/^[ .]/.test(longName));
  assert.ok(safeName("https://example.org/...").length > 0);
});
test("transfers guards malformed anchor URLs and cancel rejections", () => {
  const src = readFileSync(
    new URL("../extension/studio/transfers.js", import.meta.url),
    "utf8",
  );
  const linksIdx = src.indexOf("const links = () =>");
  assert.ok(linksIdx >= 0);
  const linksBlock = src.slice(linksIdx, linksIdx + 650);
  assert.match(linksBlock, /try\s*\{[\s\S]*new URL\(href\)[\s\S]*catch[\s\S]*return false/);
  const cancelIdx = src.indexOf("item.id = current;");
  assert.ok(cancelIdx >= 0);
  assert.match(
    src.slice(cancelIdx, cancelIdx + 120),
    /chrome\.downloads\.cancel\(current\)\.catch\(/,
  );
});
test("workflows guards malformed URLs in recordSteps and clamps gif height", () => {
  const src = readFileSync(
    new URL("../extension/studio/workflows.js", import.meta.url),
    "utf8",
  );
  const safeIdx = src.indexOf("const safe = (e) =>");
  assert.ok(safeIdx >= 0);
  const safeBlock = src.slice(safeIdx, safeIdx + 700);
  assert.match(safeBlock, /try\s*\{[\s\S]*new URL\(e\.href\)[\s\S]*catch/);
  const gifIdx = src.indexOf("export async function gif(");
  assert.ok(gifIdx >= 0);
  const gifBlock = src.slice(gifIdx, gifIdx + 600);
  assert.match(gifBlock, /canvas\.height\s*=\s*Math\.max\(\s*1,/);
});
test("studio guards timed recording pause/resume race, awaits verify journal, and clears task UI", () => {
  const src = readFileSync(
    new URL("../extension/studio/studio.js", import.meta.url),
    "utf8",
  );
  const tickIdx = src.indexOf("const tick = async");
  assert.ok(tickIdx >= 0);
  const tickBlock = src.slice(tickIdx, tickIdx + 1200);
  assert.match(tickBlock, /epoch/);
  const verifyIdx = src.indexOf('task.verify ? "Result verified, continue"');
  assert.ok(verifyIdx >= 0);
  const verifyBlock = src.slice(verifyIdx, verifyIdx + 320);
  assert.match(verifyBlock, /async\s*\(\)\s*=>[\s\S]*await journal\(task,\s*"Confirmed by user"\)/);
  const clearIdx = src.indexOf('btn("Clear local tools data"');
  assert.ok(clearIdx >= 0);
  const clearBlock = src.slice(clearIdx, clearIdx + 550);
  assert.match(clearBlock, /if\s*\(task\)\s*hideActivity\(task\)/);
  assert.match(clearBlock, /sync\(\)/);
});
