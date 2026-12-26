import test from "node:test";
import assert from "node:assert/strict";
import { compose, snapshot, history } from "../extension/context.js";
import { dispatchJob, nextTime } from "../extension/schedules.js";
const source = {
  title: "Fixture",
  url: "https://example.com/",
  selection: false,
  truncated: false,
  controls: [],
  text: "Page 1",
};
const prompt = "Sample\n\n[Tea for Three context]\nmock";
const text = compose(prompt, [source]);
test("snapshots accept old timestamps and preserve delimiter text without live grants", () => {
  const parsed = snapshot(text);
  assert.equal(parsed.prompt, prompt);
  assert.equal(parsed.sources[0].time, undefined);
  assert.equal(
    snapshot(compose(prompt, [{ ...source, time: 123 }])).sources[0].time,
    123,
  );
  assert.equal(
    snapshot(text.replace('"source":1', '"key":"local","tabId":33,"source":1'))
      .sources[0].key,
    undefined,
  );
  for (const input of [
    prompt,
    text + "!",
    text.replace("https:", "file:"),
    compose(prompt, [source, source]).replace('"source":2', '"source":1'),
    compose(prompt, Array(6).fill(source)),
  ])
    assert.equal(snapshot(input), undefined);
});
test("two turns can each have a distinct [1] and ambiguous runs fail closed", () => {
  const messages = [
    { id: "a", role: "user", text },
    {
      id: "b",
      role: "user",
      text: compose(prompt, [{ ...source, text: "Page 2" }]),
    },
  ];
  const runs = [
    { id: 1, userMessageId: "a" },
    { id: 2, userMessageId: "b" },
  ];
  const { byRun } = history({ messages, runs });
  assert.equal(byRun.get(1)[0].text, "Page 1");
  assert.equal(byRun.get(2)[0].text, "Page 2");
  assert.equal(
    history({ messages, runs: [...runs, ...runs] }).byRun.get(1),
    null,
  );
});
test("daily schedules skip missed occurrences and one-shot jobs never repeat", () => {
  const when = +new Date(2026, 2, 1, 12);
  const now = +new Date(2026, 2, 4, 13);
  assert.equal(nextTime({ when, daily: true }, now), +new Date(2026, 2, 5, 12));
  assert.equal(nextTime({ when, daily: false }, now), null);
});
test("scheduled turns reject changed destinations or overlapping work before message dispatch", async () => {
  let created;
  const job = {
    projectId: "project",
    model: { instanceId: "local", model: "test" },
    text: "Check tests",
  };
  const api = {
    shell: async () => ({ projects: [{ id: "project" }] }),
    dispatch: async (cmd) => {
      assert.equal(cmd.type, "thread.create");
      created = cmd;
    },
    thread: async (id) => ({
      thread: { ...created, id, runtimeMode: "full-access" },
      messages: [],
      runs: [],
    }),
  };
  await assert.rejects(
    dispatchJob(api, job, async () => {}),
    /Destination changed/,
  );
  api.thread = async () => ({ runs: [{ status: "waiting" }] });
  await assert.rejects(
    dispatchJob(api, job, async () => {}),
    /Previous run unresolved/,
  );
});
