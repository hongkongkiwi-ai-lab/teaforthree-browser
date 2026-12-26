import { regression } from "../extension/studio/workflows.js";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { spawn } from "node:child_process";
let fixed = false;
const server = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(
    `<main><button onclick="document.querySelector('p').innerText='${fixed ? "Saved" : "Failed"}'">Save</button><p>Ready</p></main>`,
  );
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
try {
  const origin = "http://127.0.0.1:" + server.address().port;
  const script = regression({
    origin,
    steps: [{ tag: "button", label: "Save", path: "/" }],
    selector: "p",
    expected: "Saved",
  });
  for (fixed of [false, true, true]) {
    const proc = spawn(
      process.execPath,
      ["--input-type=module", "-e", script],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    let err = "";
    proc.stderr.on("data", (s) => (err += s));
    const [code] = await once(proc, "close");
    if (fixed) assert.equal(code, 0, err);
    else {
      assert.notEqual(code, 0);
      assert.match(err, /Expected text missing/);
    }
  }
  console.log(
    "Pass: exported test detected a failed save and passed twice after the fixture fix.",
  );
} finally {
  server.close();
}
