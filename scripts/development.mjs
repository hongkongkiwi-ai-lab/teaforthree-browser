import { cpSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
const target = resolve(process.argv[2] || "Tea-development");
mkdirSync(target);
cpSync("extension", target, { recursive: true });
const path = join(target, "manifest.json"),
  m = JSON.parse(readFileSync(path));
delete m.update_url;
m.key = JSON.parse(readFileSync("bridge/development.json")).key;
writeFileSync(path, JSON.stringify(m, null, 2) + "\n");
execFileSync("zip", ["-qrX", target + ".zip", ".", "-x", "*.DS_Store"], {
  cwd: target,
});
console.log(target);
