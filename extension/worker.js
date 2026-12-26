chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() =>
    chrome.contextMenus.create({
      id: "ask",
      title: "Ask T3 about selection",
      contexts: ["selection"],
    }),
  );
});
chrome.action.onClicked.addListener((tab) =>
  chrome.sidePanel.open({ windowId: tab.windowId }),
);
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== "ask") return;
  chrome.sidePanel.open({ windowId: tab.windowId });
  chrome.storage.session.set({
    ["selection" + tab.windowId]: { id: tab.id, time: Date.now() },
  });
});
