import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { memo, worksheet, slides } from "../extension/studio/office.js";
async function content(blob) {
  const dir = mkdtempSync(join(tmpdir(), "tea-doc-"));
  try {
    const path = join(dir, "document.zip");
    writeFileSync(path, new Uint8Array(await blob.arrayBuffer()));
    execFileSync("unzip", ["-t", path]);
    assert.equal(
      execFileSync("unzip", ["-p", path, "mimetype"], { encoding: "utf8" }),
      blob.type,
    );
    return execFileSync("unzip", ["-p", path, "content.xml"], {
      encoding: "utf8",
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
test("editable documents escape text and retain separate slide frames", async () => {
  const doc = await content(memo("Title", "<unsafe> & notes"));
  assert.match(doc, /&lt;unsafe&gt; &amp; notes/);
  const deck = await content(
    slides([
      { heading: "Slide", body: "First" },
      { heading: "Next", body: "Second" },
    ]),
  );
  assert.match(deck, /xmlns:drawing:1.0/);
  assert.equal(deck.match(/<draw:frame /g).length, 4);
});
test("only the reviewed spreadsheet total becomes a formula", async () => {
  const sheet = await content(
    worksheet(
      [
        ["Place", "Amount"],
        ["=1+2", "2"],
        ["Here", "3"],
      ],
      1,
    ),
  );
  assert.equal(sheet.match(/table:formula=/g).length, 1);
  assert.ok(sheet.includes("SUM([.B2:.B3])"));
  assert.match(sheet, /office:value="5"/);
  assert.ok(sheet.includes("<text:p>=1+2</text:p>"));
  assert.throws(() => worksheet([["Test"], ["=1"]], 0));
  assert.throws(() => worksheet([]));
});
