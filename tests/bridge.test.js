import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("native grants, revision conflicts, browser review and revocation across processes", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "tea-bridge-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  function run(input, ...args) {
    const r = spawnSync(process.execPath, ["bridge/tea.mjs", ...args], {
      input,
      env: { ...process.env, TEA_DATA: dir },
    });
    assert.equal(r.status, 0, r.stderr.toString());
    return r.stdout;
  }
  function native(op, fields = {}) {
    const body = Buffer.from(JSON.stringify({ op, ...fields })),
      header = Buffer.alloc(4);
    header.writeUInt32LE(body.length);
    const out = run(
      Buffer.concat([header, body]),
      "--native",
      "chrome-extension://gkgdpjkpniggjcpbmainkaifljdpcebp/",
    );
    assert.equal(out.length, out.readUInt32LE() + 4);
    return JSON.parse(out.subarray(4));
  }
  const rpc = (method, params) =>
    JSON.parse(
      run(JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) + "\n"),
    );
  const tool = (name, args = {}) =>
    rpc("tools/call", { name: "tea_" + name, arguments: args }).result;
  const read = (r) => JSON.parse(r.content[0].text);
  assert.equal(rpc("tools/list").result.tools.length, 5);
  assert.deepEqual(read(tool("list")), []);
  const { id } = native("share", {
    title: "Candidate roles",
    body: "First",
  }).value;
  assert.equal(read(tool("read", { id })).body, "First");
  assert.equal(
    read(tool("update", { id, body: "New", revision: 1 })).revision,
    2,
  );
  assert.ok(native("update", { id, body: "Stale", revision: 1 }).error);
  assert.equal(
    read(tool("request", { id, goal: "Review tabs", revision: 2 })).revision,
    3,
  );
  assert.ok(tool("request", { id, goal: "Duplicate", revision: 3 }).isError);
  assert.equal(native("read", { id }).value.request, "Review tabs");
  assert.equal(native("dismiss", { id, revision: 3 }).value.request, null);
  const change = { id, revision: 4, state: '{"0":{"saved":[1]}}' };
  assert.ok(tool("widgets", change).isError);
  assert.deepEqual(
    native("sync", { id, revision: 4, enabled: true }).value.widgets,
    {},
  );
  change.revision = 5;
  assert.ok(
    tool("widgets", { ...change, state: '{"0":{"draft":"secret"}}' }).isError,
  );
  assert.deepEqual(read(tool("widgets", change)).widgets[0].saved, [1]);
  assert.ok(tool("widgets", change).isError);
  assert.deepEqual(
    read(tool("update", { id, revision: 6, body: "Reordered" })).widgets,
    {},
  );
  assert.equal(
    native("sync", { id, revision: 7, enabled: false }).value.widgets,
    null,
  );
  assert.equal(native("revoke", { id }).value.removed, true);
  assert.ok(tool("read", { id }).isError);
  const checklist = native("share", {
    title: "Checklist",
    body: "- [ ] A\n- [x] B\n- [ ] C",
  }).value;
  native("sync", { id: checklist.id, revision: 1, enabled: true });
  const partial = read(
    tool("widgets", {
      id: checklist.id,
      revision: 2,
      state: '{"0":{"checked":[true]}}',
    }),
  );
  assert.deepEqual(partial.widgets[0].checked, [true, true, false]);
  const moved = read(
    tool("update", {
      id: checklist.id,
      revision: 3,
      body: "- [ ] C\n- [ ] A\n- [ ] B",
    }),
  );
  assert.deepEqual(moved.widgets[0].checked, [false, true, true]);
  const nullArgs = tool("read", null);
  assert.ok(nullArgs.isError);
  assert.doesNotMatch(nullArgs.content[0].text, /Cannot read properties of null/);
});

test("manage.mjs handles missing database without crashing or creating one", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "tea-manage-empty-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const r = spawnSync(process.execPath, ["bridge/manage.mjs", "list"], {
    env: { ...process.env, TEA_DATA: dir },
  });
  assert.equal(r.status, 0, r.stderr.toString());
  const rev = spawnSync(
    process.execPath,
    ["bridge/manage.mjs", "revoke", "missing-id"],
    { env: { ...process.env, TEA_DATA: dir } },
  );
  assert.equal(rev.status, 0, rev.stderr.toString());
  assert.match(rev.stdout.toString(), /No matching board/);
});
