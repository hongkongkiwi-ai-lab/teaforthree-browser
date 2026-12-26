import test from "node:test";
import assert from "node:assert/strict";
import { step, delta, packet } from "../extension/agent/engine.js";
import { siteRecipe } from "../extension/agent/tools.js";
import { parseRows, mapRecord, calendarFile } from "../extension/agent/work.js";
test("browser steps require a typed operation and an existing reference", () => {
  const pages = [{ controls: [{ id: "E1", to: "https://example.com/a" }] }];
  const run = (a) =>
    step("TEA_STEP " + JSON.stringify({ source: 1, id: "E1", ...a }), pages);
  assert.equal(run({ kind: "open" }).kind, "open");
  for (const a of [
    { kind: "click" },
    { kind: "evaluate" },
    { kind: "read", source: 0 },
    { kind: "fill", id: "E3" },
  ])
    assert.throws(() => run(a));
});
test("the model receives only approved page text and available operations", () => {
  const page = {
    text: "Reviewed",
    controls: [{ id: "E5", label: "Secret" }],
    key: "internal",
    location: "private",
    url: "https://example.org",
  };
  const msg = packet(
    {
      pages: [page, { text: "Not approved" }],
      goal: "test",
      turns: 0,
      limit: 3,
    },
    0,
  );
  assert.match(msg, /Reviewed/);
  assert.doesNotMatch(msg, /Not approved|internal|private|Secret/);
  assert.deepEqual(delta("first\nsecond", "second\nthird"), {
    added: ["third"],
    removed: ["first"],
  });
});
test("site hints match actual domain boundaries", () => {
  assert.match(siteRecipe("https://uk.linkedin.com/jobs").title, /jobs/);
  assert.equal(siteRecipe("https://notlinkedin.com/jobs"), undefined);
});
test("record mapping ignores unmatched or ambiguous fields", () => {
  const rows = parseRows('ID,Name,Notes\n1,"Doe, Sam","text\nbody"');
  assert.equal(rows[1][1], "Doe, Sam");
  assert.deepEqual(
    mapRecord(rows[0], rows[1], [
      { type: "text", name: "Name" },
      { type: "text", name: "Notes" },
      { type: "text", name: "Notes" },
    ]),
    [[0, "Doe, Sam"]],
  );
  assert.throws(() => parseRows("one,two\nthree"));
});
test("meeting drafts escape inserted lines and carry no recipients", () => {
  const data = calendarFile("Review\nATTENDEE:other", 1, 5000, "x");
  assert.doesNotMatch(data, /\r\nATTENDEE:/);
  assert.match(data, /BEGIN:VEVENT/);
});
import { reconcile } from "../extension/agent/work.js";
import { bridgeGoal } from "../extension/agent/background.js";
import { actionable } from "../extension/agent/requests.js";
test("record reconciliation preserves formatting and flags ambiguous records", () => {
  const rows = reconcile(
    "ID,Count\n01,10\n2,4\n3,4\n5,9",
    "ID,Count\n01,11\n2,4\n3,4\n3,4\n6,0",
  );
  assert.deepEqual(rows[1], ["01", "Changed", "Count", "10", "11"]);
  assert.deepEqual(
    rows.slice(2).map((r) => r[1]),
    ["Matched", "Duplicate ID", "Original only", "Incoming only"],
  );
  assert.throws(() => reconcile("ID,X\n1,2", "X,ID\n2,1"));
});
test("only a complete bridge marker produces a review request", () => {
  assert.equal(
    bridgeGoal({ role: "assistant", text: "TEA_REQUEST Review calendar" }),
    "Review calendar",
  );
  for (const text of [
    "example TEA_REQUEST now",
    "TEA_REQUEST do\nmore",
    "@browser bad",
  ])
    assert.ok(!bridgeGoal({ role: "assistant", text }));
  assert.ok(
    !bridgeGoal({
      role: "assistant",
      text: "TEA_REQUEST read",
      streaming: true,
    }),
  );
});
test("provider approval requires a live explicit request with a complete prompt", () => {
  const req = {
    id: "a",
    status: "pending",
    kind: "command",
    responseCapability: { type: "live" },
  };
  const item = {
    requestId: "a",
    type: "approval_request",
    requestKind: "command",
    prompt: "echo hello",
    options: [{ decision: "accept" }, { decision: "decline" }],
  };
  const p = {
    thread: { runtimeMode: "approval-required" },
    runtimeRequests: [req],
    turnItems: [item],
  };
  assert.equal(actionable(p).length, 1);
  for (const change of [
    { fullAccessOverride: true },
    { prompt: "" },
    { options: [] },
    { requestId: "wrong" },
  ])
    assert.equal(
      actionable({ ...p, turnItems: [{ ...item, ...change }] }).length,
      0,
    );
  req.status = "resolved";
  assert.equal(actionable(p).length, 0);
});
