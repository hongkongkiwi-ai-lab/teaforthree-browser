import { execFileSync } from "node:child_process";
// Disposable unsigned development identity. Chrome prompts are not automated.
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  cpSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { homedir, tmpdir } from "node:os";

import { launch } from "./live.js";
import assert from "node:assert/strict";
const temp = mkdtempSync(join(tmpdir(), "tea-native-")),
  dir = join(temp, "extension");
const hosts = join(temp, "profile", "NativeMessagingHosts");
const name = "app.teaforthree.test" + process.pid;
const host = join(hosts, name + ".json");
const { id: extensionId, key } = JSON.parse(
  readFileSync("bridge/development.json"),
);
let ctx;
try {
  cpSync("extension", dir, { recursive: true });
  const modulePath = join(dir, "workspace.js");
  writeFileSync(
    modulePath,
    readFileSync(modulePath, "utf8").replace("app.teaforthree.board", name),
  );
  writeFileSync(
    join(dir, "test.html"),
    '<button id="workspace">Workspace</button><script type="module" src="test.js"></script>',
  );
  writeFileSync(
    join(dir, "test.js"),
    `import {workspace} from "./workspace.js";
  const desk=workspace({context:()=>({project:"p",id:"t",thread:{title:"Test UI"}}),refresh(){}});
  await chrome.storage.session.set({"connection:test":{id:"test",remember:false}});
  await desk.load({id:"test"});
  await desk.show("- [ ] One");`,
  );
  const m = JSON.parse(readFileSync(join(dir, "manifest.json")));
  m.key = key;
  m.permissions.push("nativeMessaging");
  m.optional_permissions = m.optional_permissions.filter(
    (p) => p !== "nativeMessaging",
  );
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(m));
  process.env.SIDECAR_TEST_EXTENSION = dir;
  mkdirSync(hosts, { recursive: true });
  const wrapper = join(temp, "run");
  writeFileSync(
    wrapper,
    '#!/bin/sh\nexport TEA_DATA="' +
      temp +
      '"\nexec "' +
      join(homedir(), "Library/Application Support/Tea for Three/native") +
      '" "$@"\n',
    { mode: 0o700 },
  );
  writeFileSync(
    host,
    JSON.stringify({
      name,
      description: "Tea test",
      path: wrapper,
      type: "stdio",
      allowed_origins: ["chrome-extension://" + extensionId + "/"],
    }),
    { flag: "wx" },
  );
  ({ ctx } = await launch({ profile: join(temp, "profile") }));
  const sw = ctx.serviceWorkers()[0];
  assert.ok(sw.url().includes(extensionId));
  const native = (message) =>
    sw.evaluate(
      ({ name, message }) => chrome.runtime.sendNativeMessage(name, message),
      { name, message },
    );
  const { value } = await native({ op: "share", title: "Smoke", body: "Test" });
  const mcp = (tool, args) => {
    const input =
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "tea_" + tool, arguments: args },
      }) + "\n";
    const data = execFileSync(
      process.execPath,
      [join(homedir(), "Library/Application Support/Tea for Three/tea.mjs")],
      {
        input,
        env: { ...process.env, TEA_DATA: temp },
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    return JSON.parse(data).result;
  };
  const id = value.id;
  assert.equal(JSON.parse(mcp("read", { id }).content[0].text).body, "Test");
  assert.ok(
    !mcp("update", { id, revision: 1, body: "Updated by MCP" }).isError,
  );
  assert.equal((await native({ op: "read", id })).value.body, "Updated by MCP");
  assert.ok(
    !mcp("request", { id, revision: 2, goal: "Compare the selected tabs" })
      .isError,
  );
  assert.equal(
    (await native({ op: "read", id })).value.request,
    "Compare the selected tabs",
  );
  assert.ok((await native({ op: "dismiss", id, revision: 3 })).value);
  const sync = await native({ op: "sync", id, revision: 4, enabled: true });
  const state = JSON.stringify({
    0: { saved: [1], stages: { 1: "Interview" } },
  });
  assert.ok(
    !mcp("widgets", { id, revision: sync.value.revision, state }).isError,
  );
  const board = (await native({ op: "read", id })).value;
  assert.deepEqual(board.widgets, JSON.parse(state));
  assert.ok(
    (await native({ op: "widgets", id, revision: board.revision, state: "{}" }))
      .value,
  );
  assert.deepEqual(JSON.parse(mcp("read", { id }).content[0].text).widgets, {});
  await native({ op: "revoke", id });
  assert.ok(mcp("read", { id }).isError);
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  await page.goto("chrome-extension://" + extensionId + "/test.html");
  const click = (label) => page.getByText(label, { exact: true }).click();
  const other = await ctx.newPage();
  await other.goto(page.url());
  await other.getByText("Pin", { exact: true }).waitFor();
  await click("Share with T3 tools");
  await click("Share this board");
  await page.getByText("Enable live widget sync", { exact: true }).waitFor();
  await other.getByText("Pin", { exact: true }).click();
  await other.getByText("Unpin", { exact: true }).waitFor();
  const record = await sw.evaluate(
    async () =>
      Object.entries(await chrome.storage.session.get(null)).find(([k]) =>
        k.startsWith("tea-work:test:"),
      )?.[1],
  );
  assert.ok(record.remote && record.pin && record.body);
  await other.close();
  await click("Enable live widget sync");
  await page.getByRole("checkbox").check();
  await page.getByText(/Widget changes synced/).waitFor();
  await click("Publish edits");
  await page.getByText("Revision 4 · Test UI", { exact: true }).waitFor();
  const [ui] = JSON.parse(mcp("list", {}).content[0].text);
  const latest = JSON.parse(mcp("read", { id: ui.id }).content[0].text);
  assert.deepEqual(latest.widgets, { 0: { checked: [true] } });
  assert.ok(
    !mcp("widgets", {
      id: ui.id,
      revision: latest.revision,
      state: JSON.stringify({ 0: { checked: [false] } }),
    }).isError,
  );
  await page.waitForFunction(
    () => document.querySelector("input[type=checkbox]")?.checked === false,
  );
  await click("Transfer between devices");
  const upload = (revision) =>
    page.getByLabel("Import Tea board or choices").setInputFiles({
      name: "choices.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          format: "tea-choices",
          id: ui.id,
          revision,
          widgets: { 0: { checked: [true] } },
        }),
      ),
    });
  await upload(latest.revision);
  await page
    .getByText(/export choices from the current board revision/)
    .waitFor();
  await upload(latest.revision + 1);
  await click("Apply reviewed shared choices");
  await page.waitForFunction(
    () => document.querySelector("input[type=checkbox]")?.checked === true,
  );
  assert.deepEqual(
    JSON.parse(mcp("read", { id: ui.id }).content[0].text).widgets,
    { 0: { checked: [true] } },
  );
  await click("Stop sync and clear shared selections");
  await page.getByText("Enable live widget sync").waitFor();
  assert.equal(
    JSON.parse(mcp("read", { id: ui.id }).content[0].text).widgets,
    null,
  );
  await click("Revoke and delete shared copy");
  await page.getByText("Share this board").waitFor({ state: "attached" });
  console.log("Pass: Workspace opt-in, checkbox sync both ways and removal.");
  console.log(
    "Pass: Chromium to native host, MCP edit and browser request, Chrome dismissal and revocation.",
  );
} finally {
  await ctx?.close();
  rmSync(host, { force: true });
  rmSync(temp, { recursive: true, force: true });
}
