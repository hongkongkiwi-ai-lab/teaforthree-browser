import { actions, digest, normalize } from "./assistant.js";
import { capture } from "./page.js";
export function registerSelection() {
  chrome.runtime.onInstalled.addListener(() =>
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({
        id: "tea-selection",
        title: "Tea for Three",
        contexts: ["selection"],
      });
      for (const [id, title] of Object.entries(actions))
        chrome.contextMenus.create({
          id,
          parentId: "tea-selection",
          title,
          contexts: ["selection"],
        });
    }),
  );
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (!Object.hasOwn(actions, info.menuItemId) || !tab?.id) return;
    const k = "selection" + tab.windowId;
    const open = chrome.sidePanel.open({ windowId: tab.windowId });
    navigator.locks
      .request(k, async () => {
        const entry = { id: tab.id, time: Date.now(), action: info.menuItemId };
        try {
          if (
            info.editable ||
            info.frameId ||
            !info.selectionText ||
            info.selectionText.length > 16000
          )
            throw Error();
          const s = await capture(tab.id, false, true);
          if (
            !s.selection ||
            normalize(info.selectionText) !== s.text ||
            s.truncated
          )
            throw Error();
          entry.doc = s.documentId;
          entry.hash = await digest(s.text);
        } catch {
          entry.failed = true;
        }
        await open;
        await chrome.storage.session.set({ [k]: entry });
      })
      .catch(() => {});
  });
}
export async function takeSelection(windowId) {
  const k = "selection" + windowId;
  return navigator.locks.request(k, async () => {
    const entry = (await chrome.storage.session.get(k))[k];
    if (!entry) return;
    await chrome.storage.session.remove(k);
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (
      !entry.failed &&
      Object.hasOwn(actions, entry.action) &&
      tab?.id === entry.id &&
      Date.now() - entry.time < 30000
    ) {
      const source = await capture(tab.id, false, true).catch(() => null);
      if (
        source?.selection &&
        source.documentId === entry.doc &&
        (await digest(source.text)) === entry.hash
      )
        return { action: entry.action, source };
    }
    throw Error(
      "Selection changed or unavailable. Select a short passage outside a form and try again.",
    );
  });
}
