import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parsePair, createThread, message } from "../extension/t3.js";
import { compose, proposal } from "../extension/context.js";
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
