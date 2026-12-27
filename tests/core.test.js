import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parsePair, createThread, message } from "../extension/t3.js";
import { compose, proposal } from "../extension/context.js";
import {
  CONNECTION_STATES,
  classifyConnectionError,
  validatePairInput,
  formatExpiry,
  connectionBadge,
} from "../extension/connection.js";
test("pairing is restricted to exact loopback addresses", () => {
  assert.deepEqual(parsePair("http://127.0.0.1:3773/pair#token=abc"), {
    origin: "http://127.0.0.1:3773",
    token: "abc",
  });
  for (const origin of [
    "https://localhost.evil.example",
    "http://user@localhost",
    "http://127.0.0.1.example",
    "file:",
    "http://example.org",
    "http://[::1]",
  ]) {
    assert.throws(() => parsePair(origin + "/pair#token=abc"));
  }
  assert.throws(() => parsePair("http://localhost/pair?token=secret"));
});
test("private pairing links always resolve to loopback on the original port", () => {
  for (const host of [
    "192.168.1.42",
    "10.0.0.5",
    "172.16.0.2",
    "172.31.0.1",
  ]) {
    const raw = `http://${host}:3773/pair#token=fixture`;
    const app = "t3code://pair?pairingUrl=" + encodeURIComponent(raw);
    for (const input of [
      raw,
      app,
      `Pairing URL: ${raw}\nApp link: ${app}\nToken: fixture`,
    ]) {
      assert.deepEqual(parsePair(input), {
        origin: "http://127.0.0.1:3773",
        token: "fixture",
      });
      assert.equal(validatePairInput(input).origin, "http://127.0.0.1:3773");
    }
  }
  for (const raw of [
    "http://172.32.0.1/pair#token=fixture",
    "http://192.168.1.1.example.org/pair#token=fixture",
    "http://user@192.168.1.1/pair#token=fixture",
    "https://10.0.0.5/pair#token=fixture",
    "http://10.0.0.5/pair",
    "http://10.0.0.5/other#token=fixture",
  ])
    assert.throws(() => parsePair(raw));
});
test("new threads are supervised. Messages cannot queue silently", () => {
  const t = createThread(
    "id",
    { instanceId: "codex", model: "fixture" },
    "test",
  );
  assert.equal(t.runtimeMode, "approval-required");
  const m = message(t.threadId, "hello");
  assert.equal(m.dispatchMode.type, "start_immediately");
  assert.notEqual(m.commandId, t.commandId);
});
const sources = [
  {
    title: "Example",
    url: "https://example.com",
    text: "Hi",
    key: "LOCAL-KEY",
    tabId: 87654,
    controls: [{ id: "E1", role: "field" }],
  },
];
test("do not send local references or attach previous context", () => {
  assert.doesNotMatch(compose("hi", sources), /LOCAL-KEY|87654/);
  assert.equal(compose("next", []), "next");
});
test("accept only a valid proposal on the last line for a known target", () => {
  const format = (a) => "T3_ACTION " + JSON.stringify(a);
  const ok = { source: 1, kind: "fill", value: "hi", id: "E1" };
  assert.equal(proposal(format(ok), sources).action.value, "hi");
  for (const bad of [
    { id: "E0" },
    { source: 2 },
    { kind: "click" },
    { value: "" },
    { kind: "execute" },
    { script: "foo" },
    { source: "1" },
    { value: "x".repeat(2001) },
  ])
    assert.equal(proposal(format({ ...ok, ...bad }), sources), undefined);
  assert.equal(proposal(format(ok) + "\ncontinued", sources), undefined);
});
test("Live Voice barge-in dispatches run.interrupt with holdQueue and send validates project selection", () => {
  const panel = readFileSync(
    new URL("../extension/panel.js", import.meta.url),
    "utf8",
  );
  const fnStart = panel.indexOf("async function interruptActiveRunForLive()");
  assert.ok(fnStart >= 0);
  const fnBody = panel.slice(fnStart, panel.indexOf("\n}", fnStart) + 2);
  assert.doesNotMatch(fnBody, /thread\.turn\.interrupt/);
  assert.match(fnBody, /type:\s*"run\.interrupt"/);
  assert.match(fnBody, /holdQueue:\s*true/);
  const sendFn = panel.indexOf("async function send(");
  assert.ok(sendFn >= 0);
  const sendStart = panel.indexOf('const project = $("project")', sendFn);
  assert.ok(sendStart >= 0);
  const sendWindow = panel.slice(sendStart, sendStart + 450);
  assert.match(sendWindow, /if\s*\(\s*!project\.value\s*\)\s*throw Error\(/);
});
test("workspace flush checks board identity before updating baseline", () => {
  const ws = readFileSync(
    new URL("../extension/workspace.js", import.meta.url),
    "utf8",
  );
  const flushStart = ws.indexOf("async function flush()");
  assert.ok(flushStart >= 0);
  const flushBody = ws.slice(flushStart, flushStart + 1600);
  const guardIdx = flushBody.indexOf("if (target !== shared) return;");
  const baseIdx = flushBody.indexOf(
    "baseline = structuredClone(saved.widgets);",
  );
  assert.ok(guardIdx >= 0 && baseIdx >= 0);
  assert.ok(
    guardIdx < baseIdx,
    "if (target !== shared) return must run before updating baseline",
  );
});
test("connection module classifies errors, validates pairing links, formats expiry, and renders badges", () => {
  const authErr = Object.assign(Error("Pairing expired or access denied."), {
    code: "AUTH_EXPIRED",
  });
  const auth = classifyConnectionError(authErr);
  assert.equal(auth.state, CONNECTION_STATES.AUTH_EXPIRED);
  assert.equal(auth.canRetry, false);
  assert.equal(auth.canRepair, true);

  const offline = classifyConnectionError(
    Error("Cannot reach local T3. Check that T3 Code is running."),
  );
  assert.equal(offline.state, CONNECTION_STATES.OFFLINE);
  assert.equal(offline.canRetry, true);
  assert.equal(offline.canRepair, true);

  const noProj = classifyConnectionError(
    Error("Add a project in T3 Code, then refresh."),
  );
  assert.equal(noProj.state, CONNECTION_STATES.NO_PROJECTS);
  assert.equal(noProj.canRetry, true);
  assert.equal(noProj.canRepair, false);

  const proto = classifyConnectionError(
    Object.assign(Error("This extension requires T3 orchestration protocol 2."), {
      code: "PROTOCOL_MISMATCH",
    }),
  );
  assert.equal(proto.state, CONNECTION_STATES.OFFLINE);
  assert.equal(proto.canRetry, false);
  assert.equal(proto.canRepair, true);

  assert.equal(validatePairInput("").empty, true);
  assert.equal(
    validatePairInput("http://127.0.0.1:3773/pair#token=abc").valid,
    true,
  );
  assert.equal(
    validatePairInput("Pairing URL: http://localhost:3773/pair#token=xyz\n")
      .valid,
    true,
  );
  assert.equal(
    validatePairInput("https://example.com/pair#token=abc").valid,
    false,
  );
  assert.equal(validatePairInput("http://127.0.0.1:3773/pair").valid, false);

  const now = 1_700_000_000_000;
  assert.equal(formatExpiry(now - 1000, now), "Expired");
  assert.equal(formatExpiry(now + 15 * 60_000, now), "Expires in 15m");
  assert.equal(formatExpiry(now + 5 * 3600_000, now), "Expires in 5h");
  assert.equal(formatExpiry(now + 3 * 86400_000, now), "Expires in 3d");

  assert.equal(
    connectionBadge(CONNECTION_STATES.DISCONNECTED, null).label,
    "Not connected",
  );
  assert.equal(
    connectionBadge(CONNECTION_STATES.CONNECTING, null).label,
    "Connecting…",
  );
  assert.equal(
    connectionBadge(CONNECTION_STATES.CONNECTED, {
      name: "Work",
      origin: "http://127.0.0.1:3773",
      expires: now + 3600_000,
    }).label,
    "Connected",
  );
  assert.equal(
    connectionBadge(CONNECTION_STATES.OFFLINE, {
      name: "Work",
      origin: "http://127.0.0.1:3773",
    }).label,
    "Offline",
  );
  assert.equal(
    connectionBadge(CONNECTION_STATES.AUTH_EXPIRED, {
      name: "Work",
      origin: "http://127.0.0.1:3773",
    }).label,
    "Expired",
  );
  assert.equal(
    connectionBadge(CONNECTION_STATES.NO_PROJECTS, {
      name: "Work",
      origin: "http://127.0.0.1:3773",
    }).label,
    "No projects",
  );
});
