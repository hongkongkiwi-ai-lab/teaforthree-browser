import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, rmSync, mkdtempSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";

const pngSize = (file) => {
  const buf = readFileSync(file);
  assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", `Invalid PNG signature: ${file}`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), colorType: buf[25] };
};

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
assert.ok(manifest.name && manifest.name.length <= 45, "Extension name exceeds 45 chars");
assert.ok(manifest.short_name && manifest.short_name.length <= 45, "short_name missing or too long");
assert.ok(manifest.description && manifest.description.length <= 132, "Manifest description exceeds 132-char CWS/Edge limit");
assert.match(manifest.homepage_url || "", /^https:\/\/github\.com\/hongkongkiwi-browser\/teaforthree-browser$/);
assert.match(update_url, /^https:\/\/github\.com\/hongkongkiwi-browser\/teaforthree-browser\//);
for (const [file, width, height, requireOpaque] of [
  ["extension/icon128.png", 128, 128, false],
  ["docs/store/edge-logo-300.png", 300, 300, true],
  ["docs/store/tile.png", 440, 280, true],
  ["docs/store/marquee.png", 1400, 560, true],
  ["docs/store/connect.png", 1280, 800, true],
  ["docs/store/home.png", 1280, 800, true],
  ["docs/store/review.png", 1280, 800, true],
]) {
  const info = pngSize(file);
  assert.equal(info.width, width, `${file} width expected ${width}, got ${info.width}`);
  assert.equal(info.height, height, `${file} height expected ${height}, got ${info.height}`);
  if (requireOpaque) assert.ok(info.colorType !== 4 && info.colorType !== 6, `${file} must not have an alpha channel (colorType=${info.colorType})`);
}
for (const doc of ["PRIVACY.md", "docs/store/listing.md", "docs/releases.md"]) {
  assert.ok(readFileSync(doc, "utf8").trim().length > 200, `Missing or empty marketplace doc: ${doc}`);
}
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
