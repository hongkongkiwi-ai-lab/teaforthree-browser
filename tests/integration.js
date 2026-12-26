// Disposable real T3 server with a local deterministic provider. macOS and the desktop CLI only.
import { spawn, execFileSync } from "node:child_process";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  rmSync,
  mkdirSync,
  symlinkSync,
  copyFileSync,
  chmodSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { once } from "node:events";
const root = mkdtempSync(join(tmpdir(), "teaforthree-test-"));
const cli = execFileSync("/usr/bin/which", ["t3"], { encoding: "utf8" }).trim();
const data = join(root, "data"),
  home = join(root, "home"),
  bin = join(root, "bin"),
  project = join(root, "project");
const env = {
  HOME: home,
  T3CODE_HOME: data,
  PATH: bin + ":/usr/bin:/bin",
  TMPDIR: tmpdir(),
  LANG: "en_US.UTF-8",
};
let server;
try {
  for (const dir of [home, bin, project, join(data, "userdata")])
    mkdirSync(dir, { recursive: true });
  symlinkSync(process.execPath, join(bin, "node"));
  const binaryPath = join(bin, "codex");
  copyFileSync("tests/provider.cjs", binaryPath);
  chmodSync(binaryPath, 0o700);
  writeFileSync(
    join(data, "userdata/settings.json"),
    JSON.stringify({
      providerInstances: {
        codex: {
          driver: "codex",
          displayName: "Fixture",
          enabled: true,
          config: { binaryPath, homePath: join(home, ".codex") },
        },
      },
    }),
  );
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = String(probe.address().port);
  probe.close();
  await once(probe, "close");
  server = spawn(
    cli,
    ["serve", "--host", "127.0.0.1", "--port", port, "--base-dir", data],
    { env, stdio: "ignore", cwd: root },
  );
  server.on("error", () => {});
  const file = join(data, "userdata/server-runtime.json");
  let state;
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null) break;
    try {
      state = JSON.parse(readFileSync(file));
      if (state.pid === server.pid) break;
    } catch {}
    await wait(200);
  }
  assert(
    state &&
      state.pid === server.pid &&
      state.origin === "http://127.0.0.1:" + port,
    "Cannot start isolated T3 server. Check the desktop CLI and local port " +
      port +
      ".",
  );
  const execute = (...args) =>
    execFileSync(cli, [...args, "--base-dir", data], {
      env,
      cwd: root,
      stdio: ["ignore", "pipe", "ignore"],
    });
  execute("project", "add", project);
  const pair = join(root, "pair.txt");
  const mint = () =>
    writeFileSync(
      pair,
      execute(
        "pair",
        "--scope",
        "orchestration:read",
        "--scope",
        "orchestration:operate",
      ),
      { mode: 0o600 },
    );
  mint();
  process.env.SIDECAR_MOCK_ORIGIN = state.origin;
  process.env.SIDECAR_MOCK_PAIR = pair;
  const { roundtrip } = await import("./roundtrip.js");
  await roundtrip(mint);
  assert.match(readFileSync(join(root, "calls"), "utf8"), /turn\/start/);
} finally {
  if (server?.pid && server.exitCode === null) {
    server.kill("SIGTERM");
    for (
      let i = 0;
      i < 50 && server.exitCode === null && !server.signalCode;
      i++
    )
      await wait(100);
    if (server.exitCode === null && !server.signalCode) server.kill("SIGKILL");
  }
  rmSync(root, { recursive: true, force: true });
}
