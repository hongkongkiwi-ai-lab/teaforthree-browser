// The panel document is disposable. Chrome session storage survives closing it
// but clears when the browser session ends. Never persist source attachments here.
export const chatPrefix = (account) => "tea-chat:" + account + ":";
export async function openChatSession(
  account,
  windowId,
  report,
  remember = false,
) {
  const prefix = chatPrefix(account) + windowId + ":";
  const db = chrome.storage.session;
  const durable = chatPrefix(account) + "widgets:";
  const isWidget = (k) =>
    !k.startsWith('["draft",') && !k.startsWith("private:");
  const area = (k) => (remember && isWidget(k) ? chrome.storage.local : db);
  const id = (k) => (isWidget(k) ? durable : prefix) + k;
  const cache = new Map();
  if (remember) {
    const local = chrome.storage.local;
    const keys = local.getKeys
      ? await local.getKeys()
      : Object.keys(await local.get(null));
    const ours = keys.filter((k) => k.startsWith(durable));
    if (ours.length)
      for (const [k, v] of Object.entries(await local.get(ours)))
        cache.set(k, v);
  }
  const keys = db.getKeys
    ? await db.getKeys()
    : Object.keys(await db.get(null));
  const ours = keys.filter(
    (k) => k.startsWith(prefix) || (!remember && k.startsWith(durable)),
  );
  if (ours.length)
    for (const [key, value] of Object.entries(await db.get(ours)))
      cache.set(key, value);
  const failed = () =>
    report(
      "Tea couldn’t save the chat state. Keep the panel open until you send your draft.",
    );
  return {
    get privateStore() {
      return this;
    },
    getItem(key) {
      return cache.get(id(key)) ?? null;
    },
    setItem(key, value) {
      const k = id(key);
      if (cache.get(k) === value) return;
      cache.set(k, value);
      return (
        isWidget(key)
          ? accountWrite(account, remember, () => area(key).set({ [k]: value }))
          : db.set({ [k]: value })
      ).catch(() => {
        if (cache.get(k) === value) cache.delete(k);
        failed();
      });
    },
    removeItem(key) {
      const k = id(key);
      if (cache.delete(k)) area(key).remove(k).catch(failed);
    },
  };
}

// Serialize retention changes with panel writes, including other windows.
export function accountWrite(id, remember, fn) {
  if (!globalThis.navigator?.locks) return fn();
  return navigator.locks.request("tea-retention:" + id, async () => {
    const key = "connection:" + id;
    const area = remember ? chrome.storage.local : chrome.storage.session;
    const account = (await area.get(key))[key];
    if (!account || !!account.remember !== !!remember)
      throw Error("Account settings changed. Reopen Tea.");
    return fn();
  });
}
export async function migrateWork(account, dest, other) {
  const prefix = chatPrefix(account.id);
  const items = Object.entries(await other.get(null)).filter(
    ([k]) =>
      k.startsWith("tea-work:" + account.id + ":") ||
      k.startsWith(prefix + "widgets:"),
  );
  const data = Object.fromEntries(items);
  await dest.set({ ...data, ["connection:" + account.id]: account });
  await other.remove(["connection:" + account.id, ...Object.keys(data)]);
}
