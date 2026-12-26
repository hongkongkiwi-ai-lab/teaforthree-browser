import { policyCheck } from "./rules.js";
import { client, createThread, message, uuid } from "./t3.js";

const prefix = "tea-job:";
const storage = (a) =>
  a.remember ? chrome.storage.local : chrome.storage.session;
const keyFor = (id) => prefix + id;
const locked = (id, fn) => navigator.locks.request(keyFor(id), fn);
export async function jobs(account) {
  const all = await storage(account).get(null);
  return Object.entries(all)
    .filter(([key, j]) => key.startsWith(prefix) && j.account === account.id)
    .map(([, j]) => j);
}
export async function removeJob(account, id) {
  await locked(id, async () => {
    const key = keyFor(id),
      db = storage(account);
    if ((await db.get(key))[key]?.account !== account.id) return;
    await db.remove(key);
    await chrome.alarms.clear(key);
  });
}
export async function schedule(account, { project, model, text, when, daily }) {
  await policyCheck(null, false, "Schedules");
  if (
    !text.trim() ||
    !project.id ||
    !model.instanceId ||
    !model.model ||
    !Number.isFinite(when) ||
    when <= Date.now() ||
    when >= account.expires
  )
    throw Error(
      "Choose a future time before the connection expires, a project, provider and model.",
    );
  const id = uuid(),
    key = keyFor(id),
    db = storage(account);
  const job = {
    id,
    account: account.id,
    environment: account.environment,
    projectId: project.id,
    title: project.title,
    model,
    text,
    when,
    daily,
    status: "Scheduled",
  };
  await db.set({ [key]: job });
  try {
    await chrome.alarms.create(key, { when });
  } catch (e) {
    await db.remove(key);
    throw e;
  }
  return job;
}
export function nextTime(job, now) {
  if (!job.daily) return null;
  const next = new Date(job.when);
  do {
    next.setDate(next.getDate() + 1);
  } while (next.getTime() <= now);
  return next.getTime();
}
export async function dispatchJob(api, job, save) {
  const shell = await api.shell();
  if (!shell.projects.some((p) => p.id === job.projectId && !p.archivedAt))
    throw Error("Project unavailable");
  if (job.threadId) {
    const previous = await api.thread(job.threadId);
    if (
      !previous.runs.length ||
      previous.runs.some(
        (r) =>
          ![
            "completed",
            "failed",
            "interrupted",
            "cancelled",
            "canceled",
          ].includes(r.status),
      )
    )
      throw Error("Previous run unresolved");
  }
  const cmd = createThread(
    job.projectId,
    job.model,
    "Scheduled · " + job.text.split("\n")[0],
  );
  await api.dispatch(cmd);
  job.threadId = cmd.threadId;
  await save();
  const { thread, messages, runs } = await api.thread(cmd.threadId);
  if (
    thread.id !== cmd.threadId ||
    thread.projectId !== job.projectId ||
    thread.archivedAt ||
    messages.length ||
    runs.length ||
    thread.runtimeMode !== "approval-required" ||
    thread.modelSelection.instanceId !== job.model.instanceId ||
    thread.modelSelection.model !== job.model.model
  )
    throw Error("Destination changed");
  await api.dispatch(message(cmd.threadId, job.text));
}

export async function wake(key) {
  if (!key.startsWith(prefix)) return;
  await locked(key.slice(prefix.length), async () => {
    const db = (await chrome.storage.session.get(key))[key]
      ? chrome.storage.session
      : chrome.storage.local;
    const job = (await db.get(key))[key];
    if (!job?.when) return;
    const accountKey = "connection:" + job.account;
    const account = (await db.get(accountKey))[accountKey];
    if (
      !account ||
      account.environment !== job.environment ||
      account.expires <= Date.now()
    ) {
      await db.remove(key);
      return;
    }
    if (job.when > Date.now()) {
      await chrome.alarms.create(key, { when: job.when });
      return;
    }
    const next = nextTime(job, Date.now());
    const save = () => db.set({ [key]: job });
    // Claim before network I/O. Never replay a possibly delivered turn.
    job.when = null;
    job.last = Date.now();
    job.status = "Delivery unconfirmed. Check T3 before scheduling again.";
    await save();
    try {
      await policyCheck(null, false, "Schedules");
      await dispatchJob(client(account), job, save);
      job.status = "Submitted to T3";
      if (next && next < account.expires) {
        job.when = next;
        await chrome.alarms.create(key, { when: next });
      } else if (next)
        job.status += " · Connection expires before the next run";
    } catch (e) {
      job.when = null;
      job.status =
        e.message === "Previous run unresolved"
          ? "Paused. Check the previous run in T3."
          : "Delivery unconfirmed. Check T3 and reschedule if needed.";
    }
    await save();
  });
}
export async function restoreJobs() {
  for (const db of [chrome.storage.local, chrome.storage.session]) {
    const all = await db.get(null);
    for (const [key, j] of Object.entries(all)) {
      if (key.startsWith(prefix) && j.when) await wake(key);
    }
  }
}
