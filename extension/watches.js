import { allow } from "./rules.js";
const prefix = "tea-watch:";
const db = () => chrome.storage.session;
const lock = (key, fn) => navigator.locks.request(key, fn);
export async function watches(account) {
  return Object.entries(await db().get(null))
    .filter(([k, v]) => k.startsWith(prefix) && v.account === account)
    .map(([, v]) => v);
}
export async function removeWatch(id) {
  const k = prefix + id;
  await lock(k, async () => {
    await db().remove(k);
    await chrome.alarms.clear(k);
  });
}
// Read only the selected node in the original document. No page text leaves it.
async function sample(selector, url) {
  if (location.href !== url || document.querySelector("input[type=password]"))
    return;
  const nodes = document.querySelectorAll(selector),
    node = nodes[0];
  if (
    nodes.length !== 1 ||
    !node.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true }) ||
    node.closest(
      "[hidden],[inert],[aria-hidden=true],input,textarea,select,[contenteditable]",
    ) ||
    node.querySelector("input,textarea,select,[contenteditable]")
  )
    return;
  const text = node.innerText?.trim();
  if (!text || text.length > 8000) return;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(digest)).join(".");
}
async function current(w) {
  const tab = await chrome.tabs.get(w.tab);
  if (!tab.url || tab.url !== w.url || tab.discarded)
    throw Error("Page changed.");
  await allow(w.url, false, "Schedules");
  const [result] = await chrome.scripting.executeScript({
    target: { tabId: w.tab, documentIds: [w.doc] },
    func: sample,
    args: [w.selector, w.url],
  });
  if (!result?.result)
    throw Error(
      "Choose a unique visible text element without form controls on a secure page.",
    );
  return result.result;
}
export async function watch(account, t, doc, selector, minutes) {
  const u = new URL(t.url);
  if (
    u.search ||
    u.hash ||
    u.username ||
    u.password ||
    ![1, 5, 15].includes(minutes)
  )
    throw Error(
      "Use a page without query parameters, credentials or a fragment.",
    );
  if ((await watches(account)).length >= 10)
    throw Error("Remove a previous watch first.");
  const id = crypto.randomUUID(),
    key = prefix + id;
  const w = {
    account,
    id,
    url: t.url,
    doc,
    selector,
    tab: t.id,
    minutes,
    checks: 0,
    until: Date.now() + 3600000,
    status: "Watching",
  };
  w.baseline = await current(w);
  await db().set({ [key]: w });
  try {
    await chrome.alarms.create(key, { periodInMinutes: minutes });
  } catch (e) {
    await db().remove(key);
    throw e;
  }
}
export async function checkWatch(key) {
  if (!key.startsWith(prefix)) return;
  await lock(key, async () => {
    const w = (await db().get(key))[key];
    if (!w || w.status !== "Watching") {
      await chrome.alarms.clear(key);
      return;
    }
    const k = "connection:" + w.account;
    const a = (await db().get(k))[k] || (await chrome.storage.local.get(k))[k];
    if (!a || a.expires <= Date.now()) {
      await db().remove(key);
      await chrome.alarms.clear(key);
      return;
    }
    w.last = Date.now();
    if (w.last >= w.until || w.checks >= 60) w.status = "Expired";
    else
      try {
        const next = await current(w);
        w.checks++;
        if (next !== w.baseline) w.status = "Change detected";
      } catch {
        w.status = "Stopped · check access, sign-in or page";
      }
    await db().set({ [key]: w });
    if (w.status === "Watching") return;
    await chrome.alarms.clear(key);
    if (await chrome.permissions.contains({ permissions: ["notifications"] }))
      await chrome.notifications
        .create({
          type: "basic",
          iconUrl: "icon128.png",
          title: "Tea for Three",
          message:
            w.status === "Change detected"
              ? "A watched element changed. Review it in the browser."
              : "A page watch ended. Check Tools for details.",
        })
        .catch(() => {});
  });
}
