import test from "node:test";
import assert from "node:assert/strict";
import {
  age,
  connectedRequest,
  appRows,
  digest,
} from "../extension/assistant.js";
test("thread permissions and gateway status stay independent", () => {
  const rows = appRows(
    {
      mcpServers: [
        { name: "A", enabled: false },
        { name: "B", enabled: true },
      ],
    },
    {
      enabled: true,
      servers: [
        { name: "A", signIn: "signed-in" },
        { name: "C", signIn: "signed-out" },
      ],
    },
  );
  assert.deepEqual(
    rows.map((r) => r.status),
    [
      "Disabled · Signed in",
      "Enabled · Login status unknown",
      "Thread access unknown · Sign in in T3",
    ],
  );
});
test("common requests trigger destination review", () => {
  for (const s of [
    "Find emails from Lee",
    "Move my meeting",
    "check my calendar",
    "Search Slack",
  ])
    assert.ok(connectedRequest(s));
  assert.equal(connectedRequest("Find jobs in London"), false);
});
test("capture age and normalized selection identity", async () => {
  assert.equal(age(1, 3600001), "Captured 1h ago");
  assert.equal(age(undefined), "Capture time unknown");
  assert.equal(await digest("two  words"), await digest("two\nwords"));
  assert.notEqual(await digest("two words"), await digest("new words"));
});
