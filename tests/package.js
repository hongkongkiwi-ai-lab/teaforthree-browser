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
    "managed.json",
    "watches.js",
    "panel.html",
    "panel.css",
    "brew.svg",
    "LICENSE",
    "panel.js",
    "everyday.js",
    "rules.js",
    "accounts.js",
    "worker.js",
    "schedules.js",
    "context.js",
    "page.js",
    "images.js",
    "t3.js",
    ...[
      "studio.js",
      "transfers.js",
      "office.js",
      "activity.js",
      "document.js",
      "workflows.js",
      "tools.css",
      "gifenc.js",
      "gifenc-LICENSE.md",
    ].map((file) => "studio/" + file),
    ...Object.values(manifest.icons),
  ],
  { cwd: "extension" },
);
execFileSync("unzip", ["-t", output]);
console.log(output);
