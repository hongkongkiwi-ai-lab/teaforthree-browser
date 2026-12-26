import { changedMetrics } from "./metrics.js";
import { client } from "../t3.js";
import { policyCheck } from "../rules.js";
import {
  advance,
  startTask,
  wakeTask,
  accountFor,
  prefix,
  snapshot,
  taskList,
} from "./engine.js";
const db = globalThis.chrome?.storage?.session;
export const watchKey = (account, thread) =>
  "tea-listen:" + account + ":" + thread;
const inboxKey = (id) => "tea-inbox:" + id;
export async function entries(account, kind) {
  return Object.entries(await db.get(null))
    .filter(
      ([key, v]) =>
        key.startsWith("tea-" + kind + ":") && v.account === account,
    )
    .map(([, v]) => v);
}
export async function unwatch(key) {
  await navigator.locks.request(key, async () => {
    await db.remove(key);
    await chrome.alarms.clear(key);
  });
}
async function notify() {
  if (await chrome.permissions.contains({ permissions: ["notifications"] }))
    await chrome.notifications
      .create({
        type: "basic",
        iconUrl: "icon128.png",
        title: "Tea for Three",
        message: "Review a browser request under Tasks.",
      })
      .catch(() => {});
}
async function queue(item) {
  const id = crypto.randomUUID();
  const prior = await entries(item.account, "inbox");
  if (prior.length >= 12) await db.remove(inboxKey(prior[0].id));
  await db.set({ [inboxKey(id)]: { ...item, id, time: Date.now() } });
  await notify();
}
export function bridgeGoal(m) {
  if (!m || m.streaming) return;
  const pattern =
    m.role === "user"
      ? /^@(?:browser|chrome)\s+([\s\S]{1,4000})$/i
      : m.role === "assistant"
        ? /^TEA_REQUEST ([^\r\n]{1,4000})$/
        : null;
  return pattern && m.text?.trim().match(pattern)?.[1];
}
export async function listen(account, thread, target) {
  await policyCheck(null, false, "Schedules");
  const a = await accountFor(account),
    p = await client(a).thread(thread);
  if (p.thread.runtimeMode !== "approval-required" || p.thread.archivedAt)
    throw Error("Choose an active supervised thread.");
  const key = watchKey(account, thread);
  const seen = p.messages
    .filter(bridgeGoal)
    .map((m) => m.id)
    .slice(-100);
  await db.set({
    [key]: {
      key,
      account,
      thread,
      title: p.thread.title,
      target,
      project: p.thread.projectId,
      seen,
      expires: Math.min(Date.now() + 86400000, a.expires),
    },
  });
  await chrome.alarms.create(key, { periodInMinutes: 1 });
}
export async function later(
  account,
  tabs,
  goal,
  minutes,
  repeat,
  project,
  automation,
) {
  await policyCheck(null, false, "Schedules");
  if (
    !Number.isInteger(minutes) ||
    minutes < 1 ||
    minutes > 1440 ||
    !goal.trim() ||
    goal.length > 4000 ||
    !project ||
    !tabs.length ||
    tabs.length > 5
  )
    throw Error("Enter a goal, 1–5 tabs and 1–1440 minutes.");
  const a = await accountFor(account);
  if (automation) await policyCheck(null, false, "NumericMonitoring");
  if (
    automation &&
    (!automation.model?.model ||
      !automation.model.instanceId ||
      automation.environment !== a.environment ||
      !Number.isInteger(automation.remaining) ||
      automation.remaining < 1 ||
      automation.remaining > 5)
  )
    throw Error("Check model and run limit.");
  const key = "tea-later:" + crypto.randomUUID();
  const when = Date.now() + minutes * 60000;
  if (when >= a.expires)
    throw Error("Connection expires before the requested time.");
  await db.set({
    [key]: {
      account,
      key,
      project,
      tabs,
      goal,
      minutes,
      automation,
      repeat,
      when,
      expires: Math.min(a.expires, Date.now() + 86400000 + 60000),
    },
  });
  await chrome.alarms.create(key, { when });
}
export async function pauseReport(key, account, paused) {
  if (!key.startsWith("tea-later:")) throw Error("Invalid schedule.");
  await navigator.locks.request(key, async () => {
    const item = (await db.get(key))[key];
    if (!item || item.account !== account || item.expires <= Date.now())
      throw Error("Schedule expired.");
    if (!!item.paused === paused) return;
    const when = Date.now() + item.minutes * 60000;
    if (!paused && when >= item.expires)
      throw Error("Next run would be after expiry. Create a new schedule.");
    item.paused = paused;
    item.when = paused ? item.expires : when;
    await db.set({ [key]: item });
    await chrome.alarms.create(key, { when: item.when });
  });
}
export async function checkRequest(key) {
  if (!key.startsWith("tea-listen:") && !key.startsWith("tea-later:")) return;
  await navigator.locks.request(key, async () => {
    const item = (await db.get(key))[key];
    const end = async () => {
      await db.remove(key);
      await chrome.alarms.clear(key);
    };
    if (!item || item.expires <= Date.now()) return end();
    if (item.paused) return;
    try {
      await policyCheck(null, false, "Schedules");
      const a = await accountFor(item.account);
      if (item.thread) {
        const p = await client(a).thread(item.thread);
        if (
          p.thread.projectId !== item.project ||
          p.thread.archivedAt ||
          p.thread.runtimeMode !== "approval-required"
        )
          return end();
        const requests = p.messages
          .filter((m) => m.id && bridgeGoal(m))
          .slice(-100);
        const unseen = requests.filter((m) => !item.seen.includes(m.id));
        if (!unseen.length) return;
        item.seen = requests.map((m) => m.id);
        await db.set({ [key]: item });
        for (const m of unseen.slice(-12))
          await queue({
            account: item.account,
            thread: item.thread,
            project: item.project,
            goal: bridgeGoal(m),
            target: item.target,
            role: m.role,
          });
      } else {
        if (item.when > Date.now()) {
          await chrome.alarms.create(key, { when: item.when });
          return;
        }
        if (item.processing)
          throw Error("Interrupted schedule. Check the prior result.");
        await db.set({ [key]: { ...item, processing: true } });
        await chrome.alarms.create(key, { when: Date.now() + 120000 });
        const prior = (await entries(item.account, "inbox")).some(
          (x) => x.key === key,
        );
        if (item.automation) {
          await policyCheck(null, false, "NumericMonitoring");
          const auto = item.automation;
          if (a.environment !== auto.environment)
            throw Error("Connection changed.");
          const pages = [];
          for (const t of item.tabs) pages.push(await snapshot(t));
          const { changes, next } = changedMetrics(item.tabs, pages);
          if (changes.length) {
            const page = pages[0];
            const id = await startTask({
              account: item.account,
              project: item.project,
              model: auto.model,
              goal: item.goal,
              actions: false,
              limit: 1,
              pages: [
                {
                  id: page.id,
                  windowId: page.windowId,
                  doc: page.doc,
                  location: page.location,
                  time: page.time,
                  url: new URL(page.url).origin,
                  title: "Scheduled numeric changes",
                  controls: [],
                  text: JSON.stringify(changes),
                  partial: true,
                },
              ],
            });
            const task = (await taskList(item.account)).find(
              (j) => j.id === id,
            );
            if (!task || !["running", "done"].includes(task.status))
              throw Error("Check T3 before scheduling again.");
            auto.remaining--;
            item.tabs = next;
            if (!auto.remaining) return end();
          }
        } else if (!prior) {
          const pages = [];
          for (const t of item.tabs) {
            const p = await snapshot(t);
            if (p.doc !== t.doc) throw Error("Document changed.");
            pages.push({
              title: p.title,
              url: p.url,
              text: p.text.slice(0, 6000),
            });
          }
          await queue({ ...item, pages });
        }
        item.when = Date.now() + item.minutes * 60000;
        if (item.repeat && item.when < item.expires) {
          await db.set({ [key]: item });
          await chrome.alarms.create(key, { when: item.when });
        } else await end();
      }
    } catch {
      await end();
      await queue({
        account: item.account,
        goal: item.goal || item.title,
        project: item.project,
        failed: true,
        automationFailed: !!item.automation,
      });
    }
  });
}
export async function clearAgent(account, forget = false) {
  if (forget) await chrome.storage.local.remove("tea-skills:" + account);
  for (const j of await taskList(account))
    await advance(j.id, account, "remove");
  for (const kind of ["listen", "later", "inbox"])
    for (const item of await entries(account, kind))
      await unwatch(kind === "inbox" ? inboxKey(item.id) : item.key);
}
export function register() {
  chrome.commands.onCommand.addListener(async (name, tab) => {
    if (name !== "pause-tasks") return;
    const windowId =
      tab?.windowId ?? (await chrome.windows.getLastFocused()).id;
    const all = Object.entries(await db.get(null));
    const monitors = all.filter(
      ([key, j]) =>
        key.startsWith("tea-later:") &&
        j.tabs.some((t) => t.windowId === windowId),
    );
    const jobs = all.filter(
      ([key, j]) =>
        key.startsWith(prefix) &&
        j.windowId === windowId &&
        !["paused", "done", "expired", "stopped"].includes(j.status),
    );
    await Promise.allSettled([
      ...jobs.map(([, j]) => advance(j.id, j.account, "pause")),
      ...monitors.map(([k, j]) => pauseReport(k, j.account, true)),
    ]);
  });
  chrome.runtime.onMessage.addListener((m, sender, reply) => {
    if (
      m?.type !== "tea-agent" ||
      sender.id !== chrome.runtime.id ||
      sender.url !== chrome.runtime.getURL("panel.html")
    )
      return;
    const handle = async () => {
      if (m.event === "start")
        return startTask({ ...m.plan, account: m.account });
      if (m.event === "check") return checkRequest(m.key);
      return advance(m.id, m.account, m.event, m.payload);
    };
    handle().then(
      (value) => reply({ ok: true, value }),
      (e) => reply({ ok: false, error: e.message }),
    );
    return true;
  });
  chrome.alarms.onAlarm.addListener(({ name }) =>
    name.startsWith(prefix) ? wakeTask(name) : checkRequest(name),
  );
}
