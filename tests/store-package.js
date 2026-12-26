import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, rmSync, mkdtempSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";

const manifest = JSON.parse(readFileSync("extension/manifest.json"));
const { version, update_url } = manifest;
assert.match(version, /^\d+\.\d+\.\d+$/);
assert.equal(JSON.parse(readFileSync("package.json")).version, version);
assert.equal(
  JSON.parse(readFileSync("package-lock.json")).packages[""].version,
  version,
);
if (process.env.GITHUB_REF_TYPE === "tag")
  assert.equal(process.env.GITHUB_REF_NAME, "v" + version);
assert.ok(update_url);
const base = resolve("teaforthree-" + version);
const out = base + "-store.zip";
const stage = mkdtempSync(join(tmpdir(), "tea-store-"));
try {
  const original = join(stage, "original");
  const check = join(stage, "check");
  execFileSync("unzip", ["-q", base + ".zip", "-d", original]);
  assert.deepEqual(
    JSON.parse(readFileSync(join(original, "manifest.json"))),
    manifest,
  );
  delete manifest.update_url;
  writeFileSync(
    join(original, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
  );
  rmSync(out, { force: true });
  execFileSync("zip", ["-qrX", out, "."], { cwd: original });
  execFileSync("unzip", ["-q", out, "-d", check]);
  execFileSync("diff", ["-qr", original, check]);
  console.log(out);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
