import { chatPrefix, migrateWork } from "./chat-session.js";
import { clearAgent } from "./agent/background.js";
import { watches, removeWatch } from "./watches.js";
import { jobs, removeJob } from "./schedules.js";
// Only extension pages may read persisted tokens. No Chrome sync storage.
const local = chrome.storage.local,
  memory = chrome.storage.session;
const prefix = "connection:";
let expiredAccounts = [];
export function consumeExpiredAccounts() {
  const list = expiredAccounts;
  expiredAccounts = [];
  return list;
}
export async function connections() {
  const persistent = typeof local.setAccessLevel === "function";
  if (persistent)
    await local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  const state = await memory.get(null);
  if (state.session) {
    const old = { ...state.session, id: "original", remember: false };
    await memory.set({ [prefix + old.id]: old });
    await memory.remove("session");
  }
  const saved = persistent ? await local.get(null) : {},
    live = await memory.get(null);
  const accounts = [];
  for (const [key, a] of Object.entries({ ...saved, ...live })) {
    if (!key.startsWith(prefix)) continue;
    if (a.expires <= Date.now()) {
      expiredAccounts.push({ name: a.name || a.label || "T3", origin: a.origin || "" });
      await forget(a);
      continue;
    }
    accounts.push(a);
  }
  return accounts;
}
export async function storeAccount(account) {
  if (account.remember && typeof local.setAccessLevel !== "function")
    throw Error("This browser supports session-only pairing.");
  const previous = (await connections()).find((a) => a.id === account.id);
  if (
    previous &&
    previous.remember !== account.remember &&
    (await jobs(previous)).length
  )
    throw Error(
      "Remove schedules before changing how long this connection is remembered.",
    );
  const key = prefix + account.id;
  const [dest, other] = account.remember ? [local, memory] : [memory, local];
  if (previous && previous.remember !== account.remember)
    return navigator.locks.request("tea-retention:" + account.id, () =>
      migrateWork(account, dest, other),
    );
  await dest.set({ [key]: account });
  await other.remove(key);
}
export async function forget(account) {
  await clearAgent(account.id, true);
  for (const w of await watches(account.id)) await removeWatch(w.id);
  for (const j of await jobs(account)) await removeJob(account, j.id);
  for (const db of [memory, local]) {
    const keys = Object.keys(await db.get(null)).filter(
      (k) =>
        k.startsWith("studio:" + account.id + ":") ||
        k.startsWith(chatPrefix(account.id)) ||
        k.startsWith("tea-work:" + account.id + ":"),
    );
    await db.remove(keys);
  }
  await Promise.all([
    memory.remove(prefix + account.id),
    local.remove([prefix + account.id, "prompts:" + account.id]),
  ]);
}
export const currentKey = (windowId) => "currentAccount:" + windowId;
export async function activate(account, windowId) {
  await memory.remove("selection" + windowId);
  await memory.set({ [currentKey(windowId)]: account.id });
  await local.set({ lastAccount: account.id });
  location.reload();
}
export async function selected(accounts, windowId) {
  const key = currentKey(windowId);
  const id =
    (await memory.get(key))[key] ||
    (await local.get("lastAccount")).lastAccount;
  return accounts.find((a) => a.id === id) || accounts[0];
}
