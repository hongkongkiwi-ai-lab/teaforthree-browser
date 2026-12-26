import { execFileSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
const manifest = JSON.parse(readFileSync("extension/manifest.json"));
const output = resolve("teaforthree-" + manifest.version + ".zip");
rmSync(output, { force: true });
execFileSync(
  "zip",
  [
    "-q",
    "-X",
    output,
    "manifest.json",
    "panel.html",
    "panel.css",
    "brew.svg",
    "LICENSE",
    "panel.js",
    "accounts.js",
    "worker.js",
    "context.js",
    "page.js",
    "images.js",
    "t3.js",
    ...Object.values(manifest.icons),
  ],
  { cwd: "extension" },
);
execFileSync("unzip", ["-t", output]);
console.log(output);
