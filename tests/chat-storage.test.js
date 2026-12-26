import { test } from "node:test";
import assert from "node:assert/strict";
import { openChatSession } from "../extension/chat-session.js";
function area() {
  const items = {};
  return {
    get: async (keys) =>
      keys
        ? Object.fromEntries([keys].flat().map((k) => [k, items[k]]))
        : items,
    getKeys: async () => Object.keys(items),
    set: async (patch) => Object.assign(items, patch),
    remove: async (k) => [k].flat().forEach((key) => delete items[key]),
  };
}
test("remembered widgets outlive the browser session, while drafts and other accounts stay separate", async (t) => {
  const storage = { session: area(), local: area() };
  globalThis.chrome = { storage };
  t.after(() => delete globalThis.chrome);
  const connect = (account, window = 1) =>
    openChatSession(account, window, assert.fail, true);
  const a = await connect("a");
  await storage.local.set({ "connection:a": { id: "a", remember: true } });
  await a.setItem("saved", "[1,3]");
  a.setItem('["draft","thread"]', "local");
  assert.equal((await connect("a", 2)).getItem('["draft","thread"]'), null);
  assert.equal((await connect("a")).getItem('["draft","thread"]'), "local");
  storage.session = area();
  const next = await connect("a", 3);
  assert.equal(next.getItem("saved"), "[1,3]");
  assert.equal(next.getItem('["draft","thread"]'), null);
  assert.equal((await connect("b")).getItem("saved"), null);
  next.removeItem("saved");
  assert.equal((await connect("a")).getItem("saved"), null);
});
import { migrateWork } from "../extension/chat-session.js";
test("disable retention moves progress and boards, blocks stale panels and leaves fields in session", async (t) => {
  const local = area(),
    session = area();
  globalThis.chrome = { storage: { local, session } };
  t.after(() => delete globalThis.chrome);
  await local.set({
    "connection:a": { id: "a", remember: true },
    "tea-work:a:x": { body: "notes" },
  });
  let failures = 0;
  const chat = await openChatSession("a", 1, () => failures++, true);
  await chat.setItem("private:email", "test");
  await chat.setItem("choices", "1");
  assert.doesNotMatch(JSON.stringify(await local.get()), /email/);
  await migrateWork({ id: "a", remember: false }, session, local);
  assert.deepEqual(await local.get(), {});
  assert.equal((await session.get())["tea-work:a:x"].body, "notes");
  const next = await openChatSession("a", 1, assert.fail, false);
  assert.equal(next.getItem("choices"), "1");
  assert.equal(next.getItem("private:email"), "test");
  await chat.setItem("choices", "old");
  assert.equal(failures, 1);
  assert.deepEqual(await local.get(), {});
});
