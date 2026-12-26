import { wake, restoreJobs } from "./schedules.js";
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
chrome.commands.onCommand.addListener(async (name, tab) => {
  if (name !== "stop-run") return;
  const windowId = tab?.windowId ?? (await chrome.windows.getLastFocused()).id;
  await chrome.runtime
    .sendMessage({ type: "review-stop", windowId })
    .catch(() => {});
});
chrome.alarms.onAlarm.addListener((alarm) => wake(alarm.name));
chrome.runtime.onStartup.addListener(restoreJobs);
chrome.runtime.onInstalled.addListener(restoreJobs);

// Never include project, prompt, account or page content on the lock screen.
chrome.storage.onChanged.addListener(async (changes) => {
  for (const [key, { oldValue, newValue }] of Object.entries(changes)) {
    if (
      !key.startsWith("tea-job:") ||
      !newValue?.last ||
      !oldValue ||
      oldValue.status === newValue.status ||
      newValue.status ===
        "Delivery unconfirmed. Check T3 before scheduling again."
    )
      continue;
    if (
      !(await chrome.permissions.contains({ permissions: ["notifications"] }))
    )
      return;
    await chrome.notifications
      .create({
        type: "basic",
        iconUrl: "icon128.png",
        title: "Tea for Three",
        message: newValue.status.startsWith("Submitted")
          ? "Scheduled prompt submitted. Check T3 for results."
          : "Check the scheduled prompt in Tea for Three.",
      })
      .catch(() => {});
  }
});
import { checkWatch } from "./watches.js";
chrome.alarms.onAlarm.addListener(({ name }) => checkWatch(name));
