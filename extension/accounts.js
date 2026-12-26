// Only extension pages may read persisted tokens. No Chrome sync storage.
const local = chrome.storage.local,
  memory = chrome.storage.session;
const prefix = "connection:";
export async function connections() {
  await local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  const state = await memory.get(null);
  if (state.session) {
    const old = { ...state.session, id: "original", remember: false };
    await memory.set({ [prefix + old.id]: old });
    await memory.remove("session");
  }
  const saved = await local.get(null),
    live = await memory.get(null);
  const accounts = [];
  for (const [key, a] of Object.entries({ ...saved, ...live })) {
    if (!key.startsWith(prefix)) continue;
    if (a.expires <= Date.now()) {
      await forget(a);
      continue;
    }
    accounts.push(a);
  }
  return accounts;
}
export async function storeAccount(account) {
  const key = prefix + account.id;
  const [dest, other] = account.remember ? [local, memory] : [memory, local];
  await dest.set({ [key]: account });
  await other.remove(key);
}
export async function forget(account) {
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
