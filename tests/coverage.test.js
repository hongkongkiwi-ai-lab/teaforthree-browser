import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

function rows(file) {
  return readFileSync(new URL("../docs/" + file, import.meta.url), "utf8")
    .split("\n")
    .filter((line) => /^\| \d+ \|/.test(line))
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((s) => s.trim()),
    );
}

test("every browser scenario has exactly one primary audit gate", () => {
  const scenarios = rows("use-cases.md").map(([id]) => id);
  const gates = rows("browser-feature-audit.md");
  assert.ok(scenarios.length >= 64);
  assert.ok(gates.length >= 70);
  assert.equal(new Set(gates.map(([id]) => id)).size, gates.length);
  for (const row of gates) {
    assert.equal(row.length, 6);
    assert.match(row[3], /^(Tested|Present|Partial|Missing|Boundary)$/);
    assert.ok(row[4].length > 10);
  }
  const mapped = gates.flatMap((row) =>
    row[5] === "—" ? [] : row[5].split(","),
  );
  assert.deepEqual(mapped.sort(), scenarios.sort());
});
