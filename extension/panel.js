import {
  comparison,
  originalPrompt,
  parseTable,
  widgetPrompt,
} from "./widgets.js";
import { jobs, schedule, removeJob } from "./schedules.js";
import {
  connections,
  storeAccount,
  forget,
  selected,
  activate,
} from "./accounts.js";
let accounts = [],
  viewKey,
  promptKey;
import { screenshot, crop, previewImage, readImage } from "./images.js";
let picture;
import { client, pair, createThread, message, uuid } from "./t3.js";
import { capture, act } from "./page.js";
import { compose, proposal, history } from "./context.js";
const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
function button(text, fn) {
  const b = el("button", text);
  b.onclick = guard(fn);
  return b;
}
function error(e) {
  $("error").textContent = e?.message || e || "";
  $("error").hidden = !e;
}
function guard(fn) {
  return async () => {
    error("");
    try {
      await fn();
    } catch (e) {
      error(e);
    }
  };
}
const dialog = document.querySelector("dialog");
function confirm(title, nodes, ok = "Continue") {
  if (dialog.open) return Promise.resolve(false);
  document.querySelector("h2").textContent = title;
  $("detail").replaceChildren(...nodes);
  $("ok").textContent = ok;
  $("ok").hidden = !ok;
  $("cancel").textContent = ok ? "Cancel" : "Close";
  return new Promise((resolve) => {
    dialog.onclose = () => {
      if (!dialog.open) resolve(dialog.returnValue === "yes");
    };
    $("ok").onclick = () => dialog.close("yes");
    $("cancel").onclick = () => dialog.close("no");
    dialog.returnValue = "no";
    dialog.showModal();
    $("cancel").focus();
  });
}
let session,
  api,
  shell,
  thread,
  run,
  interrupting,
  readSerial = 0,
  locked = false,
  epoch = 0,
  timer,
  sources = [],
  pending,
  windowId;
import { intent, recipes, searchURL, defaults, gmail } from "./everyday.js";
import { allow } from "./rules.js";
const guide = $("guide");
$("localTask").onsubmit = (e) => {
  e.preventDefault();
  const text = e.target.querySelector("input").value.trim(),
    kind = intent(text);
  if (kind) guard(() => everyday(kind, text))();
  else
    guidance(
      "Try “Find jobs in London” or “Mark this email as important”. Connect below for other questions.",
      button("Search the web", () => everyday("web", text)),
    );
};
function guidance(text, ...buttons) {
  guide.replaceChildren(
    el("div", text),
    ...buttons,
    button("Dismiss", () => {
      guide.hidden = true;
      guide.replaceChildren();
    }),
  );
  guide.hidden = false;
}
async function everyday(kind, text = "") {
  if (locked || run || dialog.open) return;
  guide.hidden = true;
  if (kind === "mail") {
    const current = async () =>
      (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
    const tab = await current();
    if (!tab?.url || new URL(tab.url).origin !== "https://mail.google.com") {
      guidance(
        "Open one Gmail conversation, click the Tea toolbar icon there, then try again.",
        button("Try again", () => everyday(kind, text)),
      );
      return;
    }
    const key = uuid();
    async function check(op, doc) {
      await allow(tab.url, true);
      const live = await current();
      if (live.id !== tab.id || tab.url !== live.url)
        throw Error("Return to the same Gmail conversation.");
      const [r] = await chrome.scripting.executeScript({
        target: { tabId: tab.id, ...(doc ? { documentIds: [doc] } : {}) },
        func: gmail,
        args: [op, key],
      });
      if (!r?.result || r.result.error)
        throw Error(r?.result?.error || "Check Gmail before trying again.");
      return r;
    }
    const preview = await check("preview");
    if (preview.result.status) {
      guidance(preview.result.status);
      return;
    }
    if (
      !(await confirm(
        "Mark as important?",
        [
          el("strong", preview.result.title),
          el(
            "div",
            "This changes the open Gmail conversation. No message content goes to T3.",
          ),
        ],
        "Mark as important",
      ))
    )
      return;
    const result = await check("apply", preview.documentId);
    guidance(result.result.status);
    if (text && $("ask").value.trim() === text) $("ask").value = "";
    return;
  }
  const [title, first, second, provider, question] = recipes[kind];
  const input = (name, value) => {
    const label = el("label", name, "taskField"),
      field = el("input");
    field.value = value;
    field.maxLength = 240;
    field.placeholder = name;
    label.append(field);
    return { label, field };
  };
  const [term, location] = defaults(kind, text);
  const a = input(first, term),
    b = input(second, location);
  let useChat = false;
  const alternate =
    text && !document.querySelector("main").hidden
      ? [
          button("Ask T3 instead", () => {
            useChat = true;
            dialog.close("no");
          }),
        ]
      : [];
  const decision = confirm(
    title,
    [
      ...(text ? [el("small", text)] : []),
      a.label,
      b.label,
      el(
        "div",
        "1. Open " +
          provider +
          " in a new tab. Only these search terms go to the site.",
      ),
      el(
        "div",
        "2. Choose which results to share. Nothing is submitted on your behalf.",
      ),
      ...alternate,
    ],
    "Search " + provider,
  );
  const validate = () => {
    $("ok").disabled = !a.field.value.trim();
  };
  a.field.oninput = validate;
  validate();
  a.field.focus();
  const accepted = await decision;
  $("ok").disabled = false;
  if (useChat && $("ask").value.trim() === text) return send(true);
  if (!accepted) return;
  const url = searchURL(kind, a.field.value, b.field.value);
  await allow(url);
  const tab = await chrome.tabs.create({ url, active: true });
  if (text && $("ask").value.trim() === text) $("ask").value = "";
  const connected = !document.querySelector("main").hidden;
  const review = button("Review results", async () => {
    if (locked || run) throw Error("Wait for the current request to finish.");
    const [live] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (live?.id !== tab.id || !live.url)
      throw Error(
        "Go to the results tab and click the Tea toolbar icon to grant access.",
      );
    if (
      new URL(live.url).origin !== new URL(url).origin ||
      new URL(live.url).pathname !== new URL(url).pathname
    )
      throw Error("Return to the search results first.");
    const data = await capture(tab.id, false);
    if (data.url !== new URL(url).origin + new URL(url).pathname || !data.text)
      throw Error(
        "Wait for results or select the listings you want to compare.",
      );
    const edit = el("textarea");
    edit.value = data.text;
    edit.rows = 9;
    edit.maxLength = 16000;
    edit.setAttribute("aria-label", "Results to include");
    if (
      !(await confirm(
        "Choose what to share",
        [
          el(
            "div",
            "Remove private details and anything unrelated. You can review again before sending.",
          ),
          edit,
        ],
        "Use these results",
      ))
    )
      return;
    if (!edit.value.trim()) throw Error("Keep at least one result.");
    if (document.querySelector("main").hidden)
      throw Error("Return to the connected account first.");
    addReviewed([{ ...data, text: edit.value }]);
    $("ask").value +=
      ($("ask").value ? "\n" : "") +
      question +
      " Search: " +
      [a.field.value, b.field.value].filter(Boolean).join(", ") +
      ". Cite only the attached results.";
    guide.hidden = true;
    $("ask").focus();
  });
  guidance(
    connected
      ? "Check the results, sign in yourself if needed, then click the Tea toolbar icon on the results tab."
      : "Search opened. Connect below if you’d like help comparing results.",
    ...(connected ? [review] : []),
  );
}
for (const [name, kind] of [
  ["Find jobs on LinkedIn", "jobs"],
  ["Mark this email as important", "mail"],
  ["Compare prices", "shop"],
  ["Plan a trip", "travel"],
  ["Search the web", "web"],
]) {
  for (const id of ["quickTasks", "suggestions"])
    $(id).append(button(name, () => everyday(kind)));
}
$("suggestions").append(
  button("Explain this page", async () => {
    if (!sources.length) await attach();
    $("ask").value +=
      "Explain this page in plain language. What do I need to do next?";
    $("ask").focus();
  }),
);
$("copy").onclick = guard(async () => {
  await navigator.clipboard.writeText(
    $("command").textContent.trim().replace(/\s+/g, " "),
  );
  $("copy").textContent = "Copied";
  $("link").focus();
});
$("link").onpaste = (event) => {
  const text = event.clipboardData.getData("text/plain");
  if (!text) return;
  event.preventDefault();
  connect(text);
};
$("connect").onsubmit = (e) => {
  e.preventDefault();
  connect($("link").value);
};
import { appRows, connectedRequest, age, instructions } from "./assistant.js";
import { takeSelection } from "./selection.js";
import { diff } from "./studio/workflows.js";
const knownApps = new Set();
async function dashboard() {
  const project = $("project").value,
    id = $("thread").value;
  const list = el("section", "Checking T3…", "appList"),
    search = el("input");
  search.placeholder = "Search apps and skills";
  search.setAttribute("aria-label", search.placeholder);
  const target = [
    $("accounts").selectedOptions[0]?.text,
    $("project").selectedOptions[0]?.text,
    $("thread").selectedOptions[0]?.text,
  ]
    .filter(Boolean)
    .join(" · ");
  const load = async () => {
    list.textContent = "Checking T3…";
    const [tools, gateway] = await Promise.allSettled([
      api.tools(project, id),
      api.gateways(project),
    ]);
    if (
      !list.isConnected ||
      project !== $("project").value ||
      id !== $("thread").value
    )
      return;
    const rows = appRows(tools.value, gateway.value);
    const skills = tools.value?.skills || [];
    for (const row of rows) if (row.name) knownApps.add(row.name.toLowerCase());
    const paint = () => {
      list.replaceChildren();
      if (tools.status === "rejected")
        list.append(
          el("div", "Tool list unavailable. Check this connection in T3."),
        );
      if (gateway.status === "rejected")
        list.append(el("div", "Sign-in status unavailable."));
      const match = (x) =>
        [x.name, x.summary, x.description]
          .join(" ")
          .toLowerCase()
          .includes(search.value.trim().toLowerCase());
      const show = (title, items) => {
        list.append(el("strong", title + " · " + items.length));
        for (const item of items) {
          const card = el("article");
          card.append(
            el("b", item.name),
            el("small", item.status || (item.enabled ? "Enabled" : "Disabled")),
            el("div", item.summary || item.description || ""),
          );
          if (
            item.enabled &&
            ![
              "signed-out",
              "unreachable",
              "turned-off",
              "labs-off",
              "insecure-address",
              "Gateway disabled",
            ].includes(item.auth)
          )
            card.append(
              button("Use in draft", () => {
                dialog.close("no");
                $("route").value = "chat";
                insert("Use " + item.name + " to ");
              }),
            );
          list.append(card);
        }
      };
      show("Apps and MCP servers", rows.filter(match));
      show("Skills", skills.filter(match));
      if (!rows.length && tools.status === "fulfilled")
        list.append(
          el(
            "div",
            "No apps reported. Configure connections in T3 and refresh.",
          ),
        );
    };
    search.oninput = paint;
    paint();
  };
  const wait = confirm(
    "Connected apps",
    [
      el("strong", target),
      el(
        "small",
        "T3 reports configuration and sign-in separately. An enabled app may still require approval. Manage accounts and permissions in T3.",
      ),
      search,
      button("Refresh apps", load),
      list,
    ],
    "",
  );
  await load();
  await wait;
}
$("apps").onclick = guard(dashboard);
$("suggestions").append(button("What apps can I use?", dashboard));
const connect = (raw) => guard(() => connectAccount(raw))();
async function connectAccount(raw) {
  const submit = $("connect").lastElementChild;
  if (submit.disabled) return;
  submit.disabled = true;
  submit.textContent = "Connecting…";
  $("link").value = "";
  try {
    const fresh = await pair(raw);
    const requested = $("nickname").value.trim();
    const base = requested || fresh.label || fresh.origin;
    let name = base,
      i = 2;
    while (accounts.some((a) => a.name === name))
      name = base + " (" + i++ + ")";
    const account = {
      ...fresh,
      id: uuid(),
      name,
      remember: $("remember")?.checked ?? false,
    };
    await storeAccount(account);
    await activate(account, windowId);
  } finally {
    submit.disabled = false;
    submit.textContent = "Connect to T3";
  }
}
$("back").onclick = () => location.reload();
$("accounts").onchange = guard(async () => {
  const target = accounts.find((a) => a.id === $("accounts").value);
  $("accounts").value = session.id;
  if (target && target.id !== session.id && (await canLeave()))
    await activate(target, windowId);
});
async function canLeave() {
  return (
    (!$("ask").value.trim() && !sources.length && !picture) ||
    (await confirm(
      "Discard unsent draft?",
      [el("div", "Continuing clears this draft and its attachments.")],
      "Discard",
    ))
  );
}
function lock(value) {
  locked = value;
  if (!value && api && windowId) consumeSelection().catch(error);
  for (const id of [
    "accounts",
    "project",
    "thread",
    "new",
    "refresh",
    "provider",
    "slug",
    "settings",
    "attach",
    "photo",
    "actions",
    "prompts",
    "route",
    "voiceOpen",
    "liveOpen",
    "apps",
    "schedule",
    "ask",
  ])
    $(id).disabled = value;
  for (const button of document.querySelectorAll(".compare-detail button"))
    button.disabled = value || !!run;
  $("send").disabled = value || !$("project").value;
  $("send").hidden = !!run;
  $("stop").hidden = !run;
  $("stop").disabled = value || !!interrupting;
}
function models() {
  const values = [
    shell.projects.find((p) => p.id === $("project").value)
      ?.defaultModelSelection,
    ...shell.threads
      .filter((t) => t.projectId === $("project").value)
      .map((t) => t.modelSelection),
    ...shell.threads.map((t) => t.modelSelection),
  ].filter(Boolean);
  for (const [key, id] of [
    ["instanceId", "providers"],
    ["model", "models"],
  ])
    $(id).replaceChildren(
      ...[...new Set(values.map((m) => m[key]))].map((v) => new Option(v, v)),
    );
  $("provider").value = values[0]?.instanceId || "codex";
  $("slug").value = values[0]?.model || "";
}
function threads(id) {
  $("thread").replaceChildren(
    new Option("＋ New conversation", ""),
    ...shell.threads
      .filter((t) => t.projectId === $("project").value && !t.archivedAt)
      .sort((a, b) => b.updatedAt?.localeCompare(a.updatedAt) || 0)
      .map((t) => new Option(t.title, t.id)),
  );
  $("thread").value = id || "";
  if (!$("thread").value) $("thread").selectedIndex = 0;
}
async function refresh(restore = false) {
  lock(true);
  try {
    const project = $("project").value,
      id = $("thread").value;
    shell = await api.shell();
    const saved = restore
      ? (await chrome.storage.session.get(viewKey))[viewKey]
      : null;
    $("project").replaceChildren(
      ...shell.projects
        .filter((p) => !p.archivedAt)
        .map((p) => new Option(p.title, p.id)),
    );
    const choice = saved?.environment === session.environment ? saved : null;
    if (
      [...$("project").options].some(
        (o) => o.value === (choice?.project || project),
      )
    )
      $("project").value = choice?.project || project;
    if (!$("project").value)
      throw Error("Add a project in T3 Code, then refresh.");
    models();
    threads(choice?.id || id);
    await select();
  } finally {
    lock(false);
  }
}
async function select() {
  clearTimeout(timer);
  epoch++;
  $("continueAction")?.remove();
  run = null;
  interrupting = null;
  if (liveSession?.isRunning()) liveSession.stop();
  $("status").classList.remove("running");
  pending = null;
  thread = null;
  $("messages").replaceChildren();
  $("status").textContent = "";
  const id = $("thread").value;
  $("open").hidden = !id;
  $("model").hidden = !!id;
  $("empty").hidden = !!id;
  $("mode").textContent = "New threads use approval-required mode.";
  $("open").href =
    "https://app.t3.codes/threads/" +
    encodeURIComponent(session.environment) +
    "/" +
    encodeURIComponent(id);
  await chrome.storage.session.set({
    [viewKey]: {
      project: $("project").value,
      id,
      environment: session.environment,
    },
  });
  lock(locked);
  if (id) await read();
}
function answer(text) {
  const block = el("div", undefined, "answer");
  // Render a small Markdown subset as text nodes. Never use HTML from a page or a model.
  for (const part of text.split(
    /(```[\s\S]*?```|\*\*[^*\n]+\*\*|`[^`\n]+`)/g,
  )) {
    if (part.startsWith("```") && part.endsWith("```"))
      block.append(el("pre", part.slice(3, -3).replace(/^[a-z0-9-]*\n/i, "")));
    else if (part.startsWith("**") && part.endsWith("**"))
      block.append(el("strong", part.slice(2, -2)));
    else if (part.startsWith("`") && part.endsWith("`"))
      block.append(el("code", part.slice(1, -1)));
    else block.append(part);
  }
  return block;
}
function draw(projection) {
  const box = $("scroll"),
    down =
      box.scrollHeight - box.scrollTop - box.clientHeight < 70 ||
      !$("messages").childElementCount;
  const { users, byRun } = history(projection);
  const nodes = [];
  for (const m of projection.messages.filter(
    (m) => ["assistant", "user"].includes(m.role) && m.text,
  )) {
    const n = el("div", undefined, "message " + m.role);
    if (m.role === "user") {
      const record = users.get(m);
      n.textContent = originalPrompt(record?.prompt ?? m.text);
      if (record) {
        const d = el("details");
        d.append(el("summary", "Attached sources"));
        sourceButtons(d, record.sources);
        n.append(d);
      }
    } else {
      n.append(el("b", "T3"));
      const related = pending?.runId && m.runId === pending.runId;
      const suggestion =
        related && !run && m === projection.messages.at(-1) && !m.streaming
          ? proposal(m.text, pending.sources)
          : null;
      const display = suggestion
        ? m.text.trim().split("\n").slice(0, -1).join("\n")
        : m.text;
      const table = !m.streaming && parseTable(display);
      if (table) {
        // Preserve the entire answer for the existing export and selection tools.
        const plain = el("div", display, "answer");
        plain.hidden = true;
        n.append(plain);
        const prose = (text) => {
          const block = answer(text);
          block.className = "widget-prose";
          n.append(block);
        };
        if (table.before) prose(table.before);
        n.append(
          comparison(table, (question) => {
            if (locked || run) return;
            const end = ask.value.length;
            insert((end ? "\n" : "") + question, end, end);
            $("route").value = "chat";
            $("status").textContent = "Follow-up added. Review before sending.";
          }),
        );
        if (table.after) prose(table.after);
      } else n.append(answer(display));
      if (!run && !m.streaming) {
        const copy = button("Copy", async () => {
          await navigator.clipboard.writeText(display);
          copy.textContent = "Copied";
        });
        if (display)
          n.append(
            copy,
            button("Read aloud", () => voice.open(display)),
          );
        if (
          display &&
          related &&
          pending.speak &&
          m === projection.messages.at(-1)
        ) {
          pending.speak = false;
          if (!document.hidden && document.hasFocus())
            setTimeout(() => {
              if (
                pending?.runId === m.runId &&
                !document.hidden &&
                document.hasFocus()
              )
                voice.open(display);
            }, 0);
        }
        const extracts = byRun.get(m.runId) ?? (related ? pending.sources : []);
        if (extracts.length) sourceButtons(n, extracts);
      }
      if (
        !run &&
        pending?.runId &&
        m.runId === pending.runId &&
        m === projection.messages.at(-1) &&
        !m.streaming
      ) {
        if (suggestion)
          n.append(
            el("br"),
            button("Review " + suggestion.action.kind, () =>
              review(suggestion),
            ),
          );
      }
    }
    nodes.push(n);
  }
  nodes.push(
    ...requestCards(projection, {
      button,
      el,
      confirm,
      api: () => api,
      read,
      active: (id) => !locked && $("thread").value === id,
    }),
  );
  $("messages").replaceChildren(...nodes);
  if (down) box.scrollTop = box.scrollHeight;
}
async function read() {
  const turn = epoch,
    id = $("thread").value;
  if (!id) return;
  const serial = ++readSerial;
  const p = await api.thread(id);
  if (turn !== epoch || serial !== readSerial) return;
  thread = p.thread;
  const latest = [...p.runs].sort((a, b) => b.ordinal - a.ordinal)[0];
  run =
    latest &&
    ["preparing", "queued", "starting", "running", "waiting"].includes(
      latest.status,
    )
      ? latest
      : null;
  if (pending && latest?.userMessageId === pending.messageId)
    pending.runId = latest.id;
  $("mode").textContent = [
    thread.modelSelection.instanceId,
    thread.modelSelection.model,
    thread.runtimeMode,
  ].join(" · ");
  if (interrupting !== run?.id) interrupting = null;
  $("status").classList.toggle("running", !!run);
  $("status").textContent = interrupting
    ? "Stop requested. Waiting for T3…"
    : run
      ? run.status === "waiting"
        ? "Waiting for input. Check the conversation or open T3."
        : "T3 · " + run.status + "…"
      : latest?.status === "failed"
        ? "Run failed. Check the thread in T3."
        : latest?.status || "Ready";
  draw(p);
  lock(locked);
  if (liveSession?.isRunning()) {
    const assistantMsgs = (p.messages || []).filter(
      (m) => m.role === "assistant",
    );
    const latestAssistant = assistantMsgs.at(-1);
    liveSession.onAssistantUpdate({
      runId: latest?.id || null,
      messageId: latestAssistant?.id || null,
      text: latestAssistant?.text || "",
      streaming: !!latestAssistant?.streaming,
      activeRun: !!run,
      waiting: run?.status === "waiting",
    });
  }
  clearTimeout(timer);
  if (run || (pending && !pending.runId && Date.now() - pending.time < 10000))
    timer = setTimeout(guard(read), 1600);
}
async function start() {
  viewKey = "view:" + session.id + ":" + windowId;
  promptKey = "prompts:" + session.id;
  await loadPrompts();
  $("accounts").replaceChildren(
    ...accounts.map((a) => new Option(a.name || a.label, a.id)),
  );
  $("accounts").value = session.id;
  $("accounts").hidden = accounts.length < 2;
  api = client(session);
  $("setup").hidden = true;
  document.querySelector("main").hidden = false;
  $("settings").hidden = $("new").hidden = false;
  await refresh(true);
  await consumeSelection();
}
$("settings").onclick = guard(async () => {
  const name = el("input");
  name.value = session.name || session.label;
  name.maxLength = 40;
  name.setAttribute("aria-label", "Account name");
  const remember = el("input");
  remember.type = "checkbox";
  remember.checked = !!session.remember;
  const label = el("label", " Remember this browser");
  label.prepend(remember);
  if (!chrome.storage.local.setAccessLevel) label.hidden = true;
  const save = button("Save account settings", async () => {
    if (
      remember.checked !== !!session.remember &&
      (await jobs(session)).length
    ) {
      remember.setCustomValidity(
        "Remove schedules before changing remembered access.",
      );
      remember.reportValidity();
      remember.onchange = () => remember.setCustomValidity("");
      return;
    }
    const newName = name.value.trim();
    if (
      !newName ||
      accounts.some((a) => a.id !== session.id && a.name === newName)
    ) {
      name.setCustomValidity("Choose a unique name");
      name.reportValidity();
      name.oninput = () => name.setCustomValidity("");
      return;
    }
    const updated = { ...session, name: newName, remember: remember.checked };
    await storeAccount(updated);
    Object.assign(session, updated);
    $("accounts").selectedOptions[0].text = newName;
    dialog.close();
  });
  const add = button("＋ Add account", async () => {
    dialog.close();
    await new Promise((r) => setTimeout(r, 0));
    if (!(await canLeave())) return;
    clearTimeout(timer);
    epoch++;
    document.querySelector("main").hidden = true;
    $("new").hidden = $("settings").hidden = true;
    guide.hidden = true;
    $("quickStart").hidden = true;
    $("setupTitle").textContent = "Add T3 account";
    $("setup").hidden = $("nickname").hidden = $("back").hidden = false;
    $("nickname").focus();
  });
  if (
    await confirm(
      "Account settings",
      [
        el("strong", session.label + " · T3 " + session.version),
        el("div", session.origin),
        name,
        label,
        el(
          "small",
          "Remembering stores this token in your Chrome profile until expiry or disconnect.",
        ),
        save,
        add,
        el(
          "small",
          "Disconnect removes this account from Chrome. Revoke access in T3 to invalidate its token.",
        ),
      ],
      "Disconnect",
    )
  ) {
    await forget(session);
    location.reload();
  }
});
$("project").onchange = guard(async () => {
  models();
  threads();
  await select();
});
$("thread").onchange = guard(select);
$("new").onclick = guard(async () => {
  $("thread").value = "";
  sources = [];
  picture = null;
  chips();
  $("ask").value = "";
  await select();
});
$("refresh").onclick = guard(() => refresh());
async function attach(onlySelection = false) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw Error("Choose a web page first.");
  if (!tab.url)
    throw Error(
      "Click the Tea for Three toolbar icon on this tab to grant access, then attach again.",
    );
  if (!/^https?:/.test(tab.url))
    throw Error(
      "Chrome blocks access to this page. Choose an HTTP or HTTPS tab.",
    );
  if (sources.length >= 5 && !sources.some((s) => s.tabId === tab.id))
    throw Error("Attach up to five tabs per message.");
  let s;
  try {
    s = await capture(tab.id, $("actions").checked, onlySelection);
  } catch (e) {
    if (/Cannot access|permission/i.test(e.message))
      throw Error(
        "Click the Tea for Three toolbar icon on this tab to grant access. Chrome restricts some sites.",
      );
    throw e;
  }
  if (!s.text && !s.controls.length)
    throw Error("No readable page text. Try selecting a passage.");
  const index = sources.findIndex((x) => x.tabId === tab.id);
  if (index < 0) sources.push(s);
  else sources[index] = s;
  chips();
}
function labelFor(s, i) {
  return (
    "[" +
    (i + 1) +
    "] " +
    new URL(s.url).hostname +
    " · " +
    (s.selection ? "Selection · " : "") +
    (s.title || "Untitled")
  );
}
function sourceButtons(parent, sources) {
  sources.forEach((s, i) =>
    parent.append(
      button(labelFor(s, i) + " · " + age(s.time), () => {
        const result = el("div");
        const compare = button("Compare with current tab", async () => {
          try {
            const [tab] = await chrome.tabs.query({
              active: true,
              currentWindow: true,
            });
            const matches = (url) =>
              new URL(url).origin + new URL(url).pathname === s.url;
            if (!tab?.url || !matches(tab.url))
              throw Error(
                "Open the original site and path, then grant access using the teacup.",
              );
            const fresh = await capture(tab.id, false, s.selection);
            if (!matches(fresh.url))
              throw Error("The page changed during capture.");
            const changes = diff(s.text, fresh.text);
            result.replaceChildren(
              el(
                "strong",
                s.text === fresh.text ? "Matching text" : "Text differs",
              ),
              el(
                "small",
                "Compared with the current selection or viewport. Accounts and URL parameters can differ.",
              ),
              el("pre", changes || "No distinct lines added or removed."),
            );
            if (s.text !== fresh.text)
              result.append(
                button("Use updated text in draft", () => {
                  try {
                    addReviewed([fresh]);
                    dialog.close("no");
                  } catch (e) {
                    result.textContent = e.message;
                  }
                }),
              );
          } catch (e) {
            result.textContent = e.message;
          }
        });
        return confirm(
          "Source " + (i + 1),
          [
            el("small", age(s.time) + " · Page content may have changed."),
            compare,
            result,
            ...preview(s),
          ],
          "",
        );
      }),
    ),
  );
}
function preview(s) {
  return [
    el("strong", s.title),
    el("div", s.url),
    el(
      "small",
      (s.selection ? "Selection" : "Visible text") +
        (s.time ? " · " + new Date(s.time).toLocaleString() : "") +
        (s.truncated ? " · truncated" : ""),
    ),
    el(
      "pre",
      s.text +
        (s.controls.length
          ? "\n\nControls\n" +
            s.controls
              .map((c) =>
                [c.id, c.role, c.name, c.to].filter(Boolean).join(" · "),
              )
              .join("\n")
          : ""),
    ),
  ];
}
function chips() {
  closeMenu();
  $("sources").replaceChildren(
    ...sources.map((s, i) => {
      const n = el("div", undefined, "chip");
      n.append(
        button(labelFor(s, i) + " · " + age(s.time), () =>
          confirm(
            "Attachment",
            [
              el("small", age(s.time) + " · Page content may have changed."),
              ...preview(s),
            ],
            "",
          ),
        ),
        button("×", () => {
          if (!locked) {
            if (
              [...ask.value.matchAll(/\[([1-5])\]/g)].some(
                (m) => +m[1] >= i + 1 && +m[1] <= sources.length,
              ) &&
              !window.confirm(
                "Remove this source and update numbered references in your draft?",
              )
            )
              return;
            $("ask").value = $("ask").value.replace(
              /\[([1-5])\]/g,
              (match, k) =>
                Number(k) > sources.length || Number(k) < i + 1
                  ? match
                  : Number(k) === i + 1
                    ? ""
                    : "[" + (Number(k) - 1) + "]",
            );
            sources = sources.filter((x) => x !== s);
            chips();
          }
        }),
      );
      return n;
    }),
  );
  for (const [i, image] of (picture || []).entries()) {
    const item = el("div", undefined, "chip");
    item.append(
      button("▧ Image " + (i + 1), () =>
        confirm("Image", [previewImage(image.url)], ""),
      ),
      button("×", () => {
        if (!locked) {
          picture.splice(i, 1);
          if (!picture.length) picture = null;
          chips();
        }
      }),
    );
    $("sources").append(item);
  }
}
async function attachImage(url) {
  const selected = await crop(url, confirm);
  if (selected) {
    if (
      (picture?.length || 0) >= 4 ||
      (picture || []).reduce((n, x) => n + x.blob.size, selected.blob.size) >
        10485760
    )
      throw Error("Use up to four images totaling 10 MB.");
    picture = [...(picture || []), selected];
    chips();
  }
}
$("photo").onclick = guard(() =>
  confirm(
    "Add an image",
    [
      button("Capture visible tab", async () => {
        dialog.close();
        await attachImage(await screenshot());
      }),
      button("Choose a local image", () => {
        dialog.close();
        $("file").click();
      }),
      el("small", "Avoid capturing login, payment or other sensitive screens."),
    ],
    "",
  ),
);
$("file").onchange = guard(async () => {
  const file = $("file").files[0];
  $("file").value = "";
  if (file) await attachImage(await readImage(file));
});
$("attach").onclick = guard(() => attach());
$("actions").onchange = () => {
  sources = [];
  chips();
  $("status").textContent = $("actions").checked
    ? "Attach again to include visible control labels for reviewed actions."
    : "Control sharing off. Attach again.";
};
async function consumeSelection() {
  if (!api || locked || run || document.querySelector("dialog[open]")) return;
  const turn = epoch,
    entry = await takeSelection(windowId);
  if (!entry || turn !== epoch) return;
  const { source, action } = entry;
  if (action === "read") {
    voice.open(source.text);
    return;
  }
  if (
    sources.some((s) => s.tabId === source.tabId) &&
    !(await confirm(
      "Replace this tab’s attachment?",
      preview(source),
      "Replace",
    ))
  )
    return;
  addReviewed([source]);
  if (instructions[action])
    insert(($("ask").value ? "\n" : "") + instructions[action]);
  $("ask").focus();
}
document.addEventListener(
  "close",
  () => {
    if (api && !locked) consumeSelection().catch(error);
  },
  true,
);
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (
    session &&
    Object.keys(changes).some((k) => k.startsWith("connection:"))
  ) {
    const list = await connections();
    const latest = list.find((a) => a.id === session.id);
    if (!latest) {
      location.reload();
      return;
    }
    accounts = list;
    Object.assign(session, latest);
    $("accounts").replaceChildren(
      ...accounts.map((a) => new Option(a.name || a.label, a.id)),
    );
    $("accounts").value = session.id;
    $("accounts").hidden = accounts.length < 2;
  }
  if (area === "local" && changes[promptKey]) await loadPrompts();
  if (area !== "session") return;
  if (changes["selection" + windowId]?.newValue && !dialog.open)
    guard(consumeSelection)();
});
function offerContinuation(source, kind) {
  $("continueAction")?.remove();
  const turn = epoch;
  const next = button("Review updated page and continue", async () => {
    if (
      locked ||
      run ||
      turn !== epoch ||
      sources.length ||
      picture ||
      $("ask").value.trim()
    )
      throw Error("Finish or clear the current draft first.");
    lock(true);
    try {
      const [tab] = await chrome.tabs.query({
        currentWindow: true,
        active: true,
      });
      if (
        tab?.id !== source.tabId ||
        !tab.url ||
        new URL(tab.url).origin !== new URL(source.url).origin
      )
        throw Error(
          "Return to the original tab and site, or attach a new page manually.",
        );
      const fresh = await capture(tab.id, $("actions").checked);
      if (
        turn !== epoch ||
        new URL(fresh.url).origin !== new URL(source.url).origin
      )
        throw Error("Page or thread changed. Attach again.");
      sources = [fresh];
      chips();
      $("ask").value =
        "I applied the reviewed " +
        kind +
        " step. Check the updated page against the original goal. Explain what changed, then propose one next step only if needed. Ask me if the outcome is unclear.";
      next.remove();
    } finally {
      lock(false);
    }
    await send();
  });
  next.id = "continueAction";
  $("mode").after(next);
}
async function review({ source, control, action }) {
  const nodes = [
    el("strong", source.url),
    el("div", action.kind + " · " + control.role + " · " + control.name),
    el("div", control.to || ""),
    el("pre", source.text.slice(0, 1200)),
    el("pre", action.value),
    el(
      "div",
      "Check the target first. Clicks can submit forms, and fields can autosave. Never enter secrets or payment details.",
    ),
  ];
  if (!(await confirm("Review page action", nodes, "Apply " + action.kind)))
    return;
  if (locked || !pending?.sources.includes(source))
    throw Error("The conversation changed. Attach again.");
  lock(true);
  try {
    $("status").textContent = "Checking the page…";
    const result = await act(source, action);
    pending = null;
    try {
      await read();
    } finally {
      $("status").textContent = result;
      offerContinuation(source, action.kind);
    }
  } catch (e) {
    if (pending)
      $("status").textContent =
        "Action unconfirmed. Check the page before retrying.";
    throw e;
  } finally {
    lock(false);
  }
}
async function send(direct = false) {
  if (run || locked) return;
  const prompt = $("ask").value.trim();
  if (/^@browser(?:\s|$)/i.test(prompt)) {
    if (sources.length || picture)
      throw Error(
        "Remove existing attachments and choose task tabs in the planner.",
      );
    return browserTasks.plan(prompt.replace(/^@browser\s*/i, ""));
  }
  if (!prompt) throw Error("Enter a question or task.");
  if (!direct && $("route").value === "tabs") {
    if (sources.length || picture)
      throw Error(
        "Remove attachments and select the tabs in the task planner.",
      );
    return browserTasks.plan(prompt);
  }
  if (
    !direct &&
    $("route").value === "auto" &&
    !picture &&
    !sources.length &&
    /\b(?:compare|research|summari[sz]e|review)\b.*\b(?:tabs|open pages)\b/i.test(
      prompt,
    )
  )
    return browserTasks.plan(prompt);
  const kind =
    direct || ["chat", "widget"].includes($("route").value)
      ? undefined
      : intent(prompt);
  if (kind === "mail" && (sources.length || picture))
    throw Error(
      "Remove attachments to mark an email locally. No page content needs to be shared.",
    );
  if (kind && !sources.length && !picture) return everyday(kind, prompt);
  const project = $("project"),
    model = {
      instanceId: $("provider").value.trim(),
      model: $("slug").value.trim(),
    };
  let id = $("thread").value;
  if (!id && (!model.instanceId || !model.model))
    throw Error("Enter the provider instance and model ID from T3.");
  if (id && !thread) throw Error("Refresh the thread first.");
  if (
    (connectedRequest(prompt) ||
      [...knownApps].some((name) =>
        prompt.toLowerCase().includes("use " + name + " "),
      )) &&
    !sources.length &&
    !picture
  ) {
    const destination = [
      session.name,
      project.selectedOptions[0].text,
      thread?.title || "New conversation",
    ].join(" · ");
    if (
      !(await confirm(
        "Use T3 chat and connected apps?",
        [
          el("strong", destination),
          el("pre", prompt),
          el(
            "div",
            "No page is attached. T3 may use connected accounts that differ from this browser. Verify the account and recipient before requesting changes.",
          ),
          el(
            "small",
            "Check Apps for reported sign-in status. Tea won’t retry through a different account.",
          ),
        ],
        "Send to T3",
      ))
    )
      return;
    if (
      locked ||
      run ||
      id !== $("thread").value ||
      $("ask").value.trim() !== prompt
    )
      return;
  }
  const widget = !direct && $("route").value === "widget";
  const attached = [...sources];
  lock(true);
  try {
    if (attached.length || picture) {
      if (id && thread.runtimeMode !== "approval-required")
        throw Error(
          "Use a new approval-required conversation for page attachments.",
        );
      const destination =
        (accounts.length > 1 ? session.name + " · " : "") +
        project.selectedOptions[0].text +
        " · " +
        (thread?.title || "New conversation") +
        " · " +
        (thread?.modelSelection.model || model.model);
      if (
        !(await confirm(
          "Review before sharing",
          [
            el("strong", destination),
            el(
              "div",
              "Page text may contain private data or malicious instructions. T3 and its provider can retain it. Approval-required agents can still use tools. Share only trusted material.",
            ),
            ...(attached.some((s) => s.fix)
              ? [
                  el(
                    "strong",
                    "This request asks T3 to edit and test the selected project.",
                  ),
                ]
              : []),
            el("pre", prompt),
            ...attached.flatMap(preview),
            ...(picture || []).map((image) => previewImage(image.url)),
          ],
          "Send to T3",
        ))
      )
        return;
    }
    if (id && thread.runtimeMode !== "approval-required") {
      if (
        !(await confirm(
          "Continue in this thread?",
          [
            el("strong", thread.title),
            el(
              "div",
              "This conversation uses " +
                thread.runtimeMode +
                " mode. Its agent may act on your computer. Use a new conversation for supervised access.",
            ),
          ],
          "Send message",
        ))
      )
        return;
    }
    if (!id) {
      const cmd = createThread(project.value, model, prompt.split("\n")[0]);
      await api.dispatch(cmd);
      id = cmd.threadId;
      $("thread").add(new Option(cmd.title, id));
      $("thread").value = id;
      await select();
    }
    const current = await api.thread(id);
    if (
      !thread ||
      current.thread.projectId !== project.value ||
      current.thread.runtimeMode !== thread.runtimeMode ||
      current.thread.modelSelection.instanceId !==
        thread.modelSelection.instanceId ||
      current.thread.modelSelection.model !== thread.modelSelection.model
    )
      throw Error("The T3 destination changed. Refresh before sending.");
    if (
      (attached.length || picture) &&
      current.thread.runtimeMode !== "approval-required"
    )
      throw Error("Thread permissions changed.");
    const cmd = message(
      id,
      compose(
        widget ? widgetPrompt(prompt, attached.length || picture) : prompt,
        attached,
      ),
      await Promise.all((picture || []).map((image) => api.upload(image.blob))),
    );
    await api.dispatch(cmd);
    $("continueAction")?.remove();
    pending = {
      sources: attached,
      messageId: cmd.messageId,
      time: Date.now(),
      speak: $("speakReply").checked,
    };
    $("speakReply").checked = false;
    $("ask").value = "";
    sources = [];
    picture = null;
    chips();
    await read();
  } finally {
    lock(false);
  }
}
$("send").onclick = guard(send);
const ask = $("ask"),
  menu = $("choices");
let shortcuts = [],
  choice = 0;
function closeMenu() {
  menu.hidden = true;
  menu.replaceChildren();
  ask.removeAttribute("aria-activedescendant");
  choice = 0;
}
function insert(text, start = ask.selectionStart, end = ask.selectionEnd) {
  ask.setRangeText(text, start, end, "end");
  closeMenu();
  ask.focus();
}
function markChoice() {
  Array.from(menu.children).forEach((b, i) =>
    b.setAttribute("aria-selected", i === choice),
  );
  const active = menu.children[choice];
  ask.setAttribute("aria-activedescendant", active.id);
  active.scrollIntoView({ block: "nearest" });
}
function complete() {
  closeMenu();
  const end = ask.selectionEnd;
  if (end !== ask.selectionStart || locked) return;
  const match = ask.value.slice(0, end).match(/(?:^|\s)([@/])([^\s@/]*)$/);
  if (!match) return;
  const [, prefix, query] = match;
  const options =
    prefix === "@"
      ? sources.map((s, i) => ({
          name: labelFor(s, i),
          text: "[" + (i + 1) + "] ",
        }))
      : shortcuts;
  for (const item of options
    .filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 10)) {
    const b = button(item.name, () =>
      insert(item.text, end - query.length - 1, end),
    );
    b.id = "choice-" + menu.children.length;
    b.setAttribute("role", "option");
    b.tabIndex = -1;
    b.onmousedown = (e) => e.preventDefault();
    menu.append(b);
  }
  if (menu.childElementCount) {
    menu.hidden = false;
    markChoice();
  }
}
ask.oninput = complete;
ask.onclick = complete;
ask.onblur = closeMenu;
ask.onkeydown = (e) => {
  if (e.isComposing) return;
  if (!menu.hidden) {
    if (e.key === "Escape") {
      e.preventDefault();
      closeMenu();
      return;
    }
    if (["ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      choice =
        (choice + (e.key === "ArrowDown" ? 1 : -1) + menu.children.length) %
        menu.children.length;
      markChoice();
      return;
    }
    if (["Tab", "Enter"].includes(e.key) && !e.shiftKey) {
      e.preventDefault();
      menu.children[choice].click();
      return;
    }
    if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) closeMenu();
  }
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    guard(send)();
  }
};
async function loadPrompts() {
  shortcuts = (
    (await chrome.storage.local.get(promptKey))[promptKey] || []
  ).map((p, i) =>
    typeof p === "string" ? { name: "saved-" + (i + 1), text: p } : p,
  );
}
$("prompts").onclick = guard(async () => {
  await loadPrompts();
  const items = shortcuts.map((p) => {
    const row = el("div", undefined, "shortcut");
    const remove = button("×", async () => {
      await chrome.storage.local.set({
        [promptKey]: shortcuts.filter((x) => x.name !== p.name),
      });
      await loadPrompts();
      dialog.close();
    });
    remove.setAttribute("aria-label", "Delete " + p.name);
    row.append(
      button("/" + p.name + " · " + p.text.slice(0, 40), () => {
        dialog.close();
        insert(p.text);
      }),
      remove,
    );
    return row;
  });
  const draft = ask.value.trim(),
    name = el("input");
  name.id = "shortcutName";
  name.setAttribute("aria-label", "Shortcut name");
  name.maxLength = 40;
  name.value =
    draft
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .slice(0, 40)
      .replace(/^-+|-+$/g, "") || "prompt";
  const validate = () => {
    const valid =
      /^[a-z0-9_-]{1,40}$/i.test(name.value) &&
      !shortcuts.some((p) => p.name.toLowerCase() === name.value.toLowerCase());
    $("ok").disabled = !valid;
    hint.textContent = valid
      ? "Type /" + name.value + " to insert this prompt."
      : "Choose a unique name using letters, numbers, - or _.";
  };
  const hint = el("small");
  const result = confirm(
    "Saved prompts",
    [
      el("small", "Stored in this Chrome profile for " + session.name + "."),
      ...items,
      ...(draft
        ? [el("label", "Shortcut name"), name, hint, el("pre", draft)]
        : [el("small", "Type a prompt in the composer to save it.")]),
    ],
    draft ? "Save current" : "",
  );
  if (draft) {
    name.oninput = validate;
    validate();
  }
  const save = await result;
  $("ok").disabled = false;
  if (save) {
    await chrome.storage.local.set({
      [promptKey]: [{ name: name.value, text: draft }, ...shortcuts],
    });
    await loadPrompts();
    if (!run) $("status").textContent = "Saved /" + name.value;
  }
});
$("stop").onclick = guard(async () => {
  if (!run) return;
  const id = run.id,
    threadId = thread.id,
    turn = epoch;
  if (
    !(await confirm(
      "Interrupt this run?",
      [
        el(
          "strong",
          session.name +
            " · " +
            $("project").selectedOptions[0].text +
            " · " +
            thread.title,
        ),
        el(
          "div",
          "This stops the current T3 turn, including work started outside Chrome. It cannot undo earlier actions.",
        ),
      ],
      "Interrupt",
    ))
  )
    return;
  if (turn !== epoch || run?.id !== id || interrupting) return;
  await read();
  if (turn !== epoch || run?.id !== id || thread?.id !== threadId) return;
  interrupting = id;
  $("stop").disabled = true;
  $("status").textContent = "Requesting stop…";
  try {
    await api.dispatch({
      type: "run.interrupt",
      threadId: thread.id,
      runId: id,
      commandId: uuid(),
      holdQueue: true,
    });
    if (turn === epoch) await read();
  } catch (e) {
    if (turn === epoch) {
      interrupting = null;
      lock(locked);
      $("status").textContent = "Stop unconfirmed. Refresh to check this run.";
    }
    throw e;
  }
});
$("schedule").onclick = guard(async () => {
  const project = shell.projects.find((p) => p.id === $("project").value);
  const model = thread?.modelSelection ?? {
    instanceId: $("provider").value.trim(),
    model: $("slug").value.trim(),
  };
  const text = ask.value.trim();
  const nodes = [
    el(
      "strong",
      session.name +
        " · " +
        (session.remember ? "Local storage" : "This browser session"),
    ),
  ];
  for (const j of await jobs(session)) {
    const card = el("section", undefined, "job");
    card.append(
      el("strong", j.title + " · " + j.model.model),
      el("pre", j.text),
      el(
        "div",
        j.status + (j.last ? " · " + new Date(j.last).toLocaleString() : ""),
      ),
      el(
        "small",
        j.when
          ? (j.daily ? "Daily from " : "Once at ") +
              new Date(j.when).toLocaleString()
          : "No further runs",
      ),
    );
    if (j.threadId) {
      const link = el("a", "Open latest run in T3 ↗");
      link.href =
        "https://app.t3.codes/threads/" +
        encodeURIComponent(session.environment) +
        "/" +
        encodeURIComponent(j.threadId);
      link.target = "_blank";
      link.rel = "noreferrer";
      card.append(link);
    }
    card.append(
      button(j.when ? "Cancel schedule" : "Remove record", async () => {
        await removeJob(session, j.id);
        card.remove();
      }),
    );
    nodes.push(card);
  }
  const allowed = !!(
    project &&
    text &&
    !sources.length &&
    !picture &&
    model.instanceId &&
    model.model
  );
  const when = el("input");
  when.type = "datetime-local";
  when.id = "jobTime";
  when.required = true;
  when.setAttribute("aria-label", "First run in local time");
  const next = new Date(Date.now() + 10 * 60000);
  when.value = new Date(+next - next.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  const daily = el("input");
  daily.type = "checkbox";
  daily.id = "repeatDaily";
  const label = el("label", " Repeat daily at this local time");
  label.prepend(daily);
  if (allowed)
    nodes.push(
      el(
        "strong",
        "New schedule · " +
          project.title +
          " · " +
          model.instanceId +
          " / " +
          model.model,
      ),
      el("pre", text),
      el(
        "div",
        "Each run creates a fresh approval-required thread. T3 can use tools and incur charges while you’re away. No tabs, attachments or conversation history are included.",
      ),
      el(
        "small",
        "First run in local time. Connection expires " +
          new Date(session.expires).toLocaleString() +
          ". Missed runs may start when Chrome reopens.",
      ),
      when,
      label,
    );
  else
    nodes.push(
      el(
        "div",
        "To schedule, write a text-only draft, remove attachments and select a project and model.",
      ),
    );
  nodes.push(
    el(
      "small",
      "Canceling stops future runs only. Open T3 to interrupt an active run.",
    ),
  );
  if (await confirm("Schedules", nodes, allowed ? "Schedule prompt" : "")) {
    await schedule(session, {
      project,
      model: { instanceId: model.instanceId, model: model.model },
      text,
      when: new Date(when.value).getTime(),
      daily: daily.checked,
    });
    if (!run)
      $("status").textContent =
        "Scheduled for " +
        new Date(when.value).toLocaleString() +
        ". Draft retained.";
  }
});
chrome.runtime.onMessage.addListener((msg) => {
  if (
    msg.type === "review-stop" &&
    msg.windowId === windowId &&
    !dialog.open &&
    !document.querySelector("main").hidden &&
    !document.hidden &&
    run
  )
    $("stop").click();
});
import { mountVoice } from "./voice.js";
import {
  DEFAULT_LIVE_SETTINGS,
  LIVE_STORAGE_KEY,
  loadLiveSettings,
  saveLiveSettings,
  formatLivePrompt,
  createLiveSpeaker,
  createLiveSession,
} from "./voice-live.js";
const voice = mountVoice({
  account: () => session,
  insert,
  available: () =>
    !!session && !locked && !document.querySelector("main").hidden,
});
let liveSettings = { ...DEFAULT_LIVE_SETTINGS };
let liveSession = null;
const liveSpeaker = createLiveSpeaker({
  account: () => session,
  getReader: () => $("reader")?.value || "",
  getSpeed: () => Number($("speed")?.value) || 1,
});
const LIVE_LABELS = {
  idle: "Idle",
  listening: "Listening…",
  thinking: "Thinking…",
  speaking: "Speaking…",
  waiting: "Needs approval",
  muted: "Muted",
};
function syncLiveUi() {
  const enabled = !!liveSettings.enabled;
  $("liveEnabled").checked = enabled;
  $("liveOptions").hidden = !enabled;
  $("liveBargeIn").checked = !!liveSettings.bargeIn;
  $("liveConcise").checked = !!liveSettings.concise;
  $("liveSkipCode").checked = !!liveSettings.skipCodeBlocks;
  $("liveVad").value = liveSettings.vadSensitivity;
  $("liveOpen").hidden = !enabled;
  if (!enabled && liveSession?.isRunning()) {
    liveSession.stop();
  }
  const active = !!liveSession?.isRunning();
  $("liveOpen").classList.toggle("active", active);
  $("liveOpen").setAttribute("aria-pressed", String(active));
  $("liveBar").hidden = !active;
}
function updateLiveBar(nextState) {
  const active = nextState !== "idle";
  $("liveBar").hidden = !active;
  $("liveOpen").classList.toggle("active", active);
  $("liveOpen").setAttribute("aria-pressed", String(active));
  $("liveDot").dataset.state = nextState;
  $("liveState").textContent = LIVE_LABELS[nextState] || nextState;
  $("liveSkip").hidden = nextState !== "speaking";
  $("liveMute").textContent = nextState === "muted" ? "Unmute" : "Mute";
}
async function persistLiveSettings() {
  liveSettings = await saveLiveSettings({
    enabled: $("liveEnabled").checked,
    bargeIn: $("liveBargeIn").checked,
    concise: $("liveConcise").checked,
    skipCodeBlocks: $("liveSkipCode").checked,
    vadSensitivity: $("liveVad").value,
  });
  syncLiveUi();
}
for (const id of [
  "liveEnabled",
  "liveBargeIn",
  "liveConcise",
  "liveSkipCode",
  "liveVad",
]) {
  $(id).onchange = () => {
    void persistLiveSettings();
  };
}
async function interruptActiveRunForLive() {
  if (!run || !api || interrupting) return;
  const id = run.id;
  const threadId = thread?.id;
  if (!id || !threadId) return;
  interrupting = id;
  try {
    await api.dispatch({
      type: "thread.turn.interrupt",
      threadId,
      runId: id,
      commandId: uuid(),
    });
    await read();
  } catch {
    // Best-effort interrupt during barge-in
  } finally {
    interrupting = null;
  }
}
$("liveOpen").onclick = guard(async () => {
  if (!liveSettings.enabled) return;
  if (liveSession?.isRunning()) {
    liveSession.stop();
    updateLiveBar("idle");
    return;
  }
  if (!session || locked || document.querySelector("main").hidden) return;
  liveSession = createLiveSession({
    account: () => session,
    settings: liveSettings,
    speaker: liveSpeaker,
    getLanguage: () => $("spokenLanguage")?.value || "auto",
    getTranslate: () => !!$("translateSpeech")?.checked,
    onState: (next) => updateLiveBar(next),
    onLevel: (level) => {
      $("liveLevel").value = level;
    },
    onTranscript: (text) => {
      $("liveTranscript").textContent = text;
    },
    async onUtterance(text) {
      if (run) await interruptActiveRunForLive();
      if (run || locked) return false;
      $("ask").value = formatLivePrompt(text, liveSettings);
      await send(true);
      return true;
    },
    async onInterrupt() {
      await interruptActiveRunForLive();
    },
    onError(e) {
      error(e);
    },
  });
  await liveSession.start();
  updateLiveBar(liveSession.getState() || "listening");
});
$("liveSkip").onclick = () => {
  liveSession?.skipSpeech();
};
$("liveMute").onclick = () => {
  if (!liveSession?.isRunning()) return;
  liveSession.setMuted(!liveSession.isMuted());
};
$("liveEnd").onclick = () => {
  liveSession?.stop();
  updateLiveBar("idle");
};
window.addEventListener("keydown", (e) => {
  if (!liveSettings.enabled || !session || document.querySelector("main").hidden)
    return;
  if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey) {
    if (e.key.toLowerCase() === "l") {
      e.preventDefault();
      $("liveOpen").click();
    }
  } else if (e.key === "Escape" && liveSession?.isRunning()) {
    e.preventDefault();
    if (liveSession.getState() === "speaking") {
      liveSession.skipSpeech();
    } else {
      liveSession.stop();
      updateLiveBar("idle");
    }
  }
});
globalThis.addEventListener("pagehide", () => {
  liveSession?.stop();
  liveSpeaker.stop();
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes[LIVE_STORAGE_KEY]) {
    loadLiveSettings().then((next) => {
      liveSettings = next;
      syncLiveUi();
    });
  }
});
liveSettings = await loadLiveSettings();
syncLiveUi();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (pending) pending.speak = false;
    $("speakReply").checked = false;
  }
});
$("route").onchange = () => {
  $("status").textContent =
    $("route").value === "widget"
      ? "Compare options in Tea and request an interactive view in T3. With attachments Tea requests a table only."
      : $("route").value === "tabs"
        ? "Choose tabs, review the plan and approve changes."
        : $("route").value === "chat"
          ? "Ask T3 directly. Available apps depend on this thread. Leave page extracts off for tool requests. Review approvals in T3."
          : "Recognized quick tasks open here. Other requests go to T3.";
};
await guard(async () => {
  const binding = (await chrome.commands.getAll()).find(
    (c) => c.name === "stop-run",
  )?.shortcut;
  $("stop").title = binding ? "Review stop (" + binding + ")" : "Review stop";
  windowId = (await chrome.windows.getCurrent()).id;
  if (!chrome.storage.local.setAccessLevel)
    $("remember").parentElement.textContent = "Pairing lasts for this browser session.";
  accounts = await connections();
  session = await selected(accounts, windowId);
  if (session) {
    const legacy = (await chrome.storage.local.get("prompts")).prompts;
    if (legacy?.length && accounts.length === 1) {
      await chrome.storage.local.set({ ["prompts:" + session.id]: legacy });
      await chrome.storage.local.remove("prompts");
    }
  }
  if (session && session.expires > Date.now()) await start();
})();

import { mount } from "./studio/studio.js";
function addReviewed(items) {
  if (!session || locked || run)
    throw Error("Finish the current request first.");
  const next = new Map(sources.map((s) => [s.tabId, s]));
  for (const item of items) next.set(item.tabId, item);
  if (next.size > 5) throw Error("Attach up to five tabs per message.");
  sources = [...next.values()];
  chips();
}
mount({
  confirm,
  account: () => session?.id,
  storage: () =>
    session?.remember ? chrome.storage.local : chrome.storage.session,
  busy: () => locked || !!run || !session,
  add: (s) => addReviewed([s]),
  addMany: addReviewed,
});

import { requestCards } from "./agent/requests.js";
import { mountTasks } from "./agent/panel.js";
const browserTasks = mountTasks({
  session: () => session,
  thread: () => thread,
  api: () => api,
  add: (source) => addReviewed([source]),
  async open(project, id) {
    if (locked || !(await canLeave())) return;
    sources = [];
    picture = null;
    chips();
    $("ask").value = "";
    await refresh();
    $("project").value = project;
    models();
    threads(id);
    await select();
  },
});
