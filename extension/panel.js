import { screenshot, crop, previewImage, readImage } from "./images.js";
let picture;
import { client, pair, createThread, message, uuid } from "./t3.js";
import { capture, act } from "./page.js";
import { compose, proposal } from "./context.js";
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
    dialog.onclose = () => resolve(dialog.returnValue === "yes");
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
  locked = false,
  epoch = 0,
  timer,
  sources = [],
  pending,
  windowId;
const suggestions = {
  "Summarize this page": "Summarize the main points with source references.",
  "Compare attached tabs":
    "Compare these pages in a table and flag differences.",
  "Investigate a bug":
    "Help diagnose this issue from the page and propose a fix.",
  "Guide me on this page": "Show me where to click to ",
};
for (const [label, value] of Object.entries(suggestions))
  $("suggestions").append(
    button(label, () => {
      $("ask").value = value;
      $("ask").focus();
    }),
  );
$("copy").onclick = guard(async () => {
  await navigator.clipboard.writeText(
    $("command").textContent.trim().replace(/\s+/g, " "),
  );
  $("copy").textContent = "Copied";
});
$("connect").onsubmit = (event) => {
  event.preventDefault();
  guard(async () => {
    const input = $("link").value;
    $("link").value = "";
    $("connect").lastElementChild.disabled = true;
    try {
      session = await pair(input);
      await chrome.storage.session.set({ session });
      await start();
    } finally {
      $("connect").lastElementChild.disabled = false;
    }
  })();
};
function lock(value) {
  locked = value;
  for (const id of [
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
    "ask",
  ])
    $(id).disabled = value;
  $("send").disabled = value || !$("project").value;
  $("send").hidden = !!run;
  $("stop").hidden = !run;
  $("stop").disabled = value;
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
      ? (await chrome.storage.session.get("view" + windowId))["view" + windowId]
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
  run = null;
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
    ["view" + windowId]: {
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
  const nodes = [];
  for (const m of projection.messages.filter(
    (m) => ["assistant", "user"].includes(m.role) && m.text,
  )) {
    const n = el("div", undefined, "message " + m.role);
    if (m.role === "user") {
      const [prompt, context] = m.text.split("\n\n[Tea for Three context]\n");
      n.textContent = prompt;
      if (context) {
        const d = el("details");
        d.append(el("summary", "Attached context"), el("span", context));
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
      n.append(answer(display));
      if (!run && !m.streaming) {
        const copy = button("Copy", async () => {
          await navigator.clipboard.writeText(display);
          copy.textContent = "Copied";
        });
        if (display) n.append(copy);
        if (related)
          pending.sources.forEach((s, i) =>
            n.append(
              button("[" + (i + 1) + "] " + new URL(s.url).hostname, () =>
                confirm("Source " + (i + 1), preview(s), ""),
              ),
            ),
          );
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
  $("messages").replaceChildren(...nodes);
  if (down) box.scrollTop = box.scrollHeight;
}
async function read() {
  const turn = epoch,
    id = $("thread").value;
  if (!id) return;
  const p = await api.thread(id);
  if (turn !== epoch) return;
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
  $("status").textContent = run
    ? run.status === "waiting"
      ? "Waiting for input. Open in T3 to respond."
      : "T3 · " + run.status + "…"
    : latest?.status === "failed"
      ? "Run failed. Check the thread in T3."
      : latest?.status || "Ready";
  draw(p);
  lock(locked);
  clearTimeout(timer);
  if (run || (pending && !pending.runId && Date.now() - pending.time < 10000))
    timer = setTimeout(guard(read), 1600);
}
async function start() {
  api = client(session);
  $("setup").hidden = true;
  document.querySelector("main").hidden = false;
  $("settings").hidden = $("new").hidden = false;
  await refresh(true);
  await consumeSelection();
}
$("settings").onclick = guard(async () => {
  if (
    await confirm(
      "Connection",
      [
        el("strong", session.label + " · T3 " + session.version),
        el("div", session.origin),
        el(
          "div",
          "Disconnect clears the session in Chrome. Revoke the client in T3 to invalidate its access token. T3 retains messages you sent.",
        ),
      ],
      "Disconnect",
    )
  ) {
    await chrome.storage.session.remove("session");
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
  sources = sources.filter((x) => x.tabId !== tab.id).concat(s);
  chips();
}
function preview(s) {
  return [
    el("strong", s.title),
    el("div", s.url),
    el(
      "small",
      (s.selection ? "Selection" : "Visible text") +
        " · " +
        new Date(s.time).toLocaleTimeString() +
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
  $("sources").replaceChildren(
    ...sources.map((s, i) => {
      const n = el("div", undefined, "chip");
      n.append(
        button(i + 1 + " · " + (s.selection ? "Selection" : s.title), () =>
          confirm("Attachment", preview(s), ""),
        ),
        button("×", () => {
          if (!locked) {
            sources = sources.filter((x) => x !== s);
            chips();
          }
        }),
      );
      return n;
    }),
  );
  if (picture) {
    const item = el("div", undefined, "chip");
    item.append(
      button("▧ Image", () =>
        confirm("Image", [previewImage(picture.url)], ""),
      ),
      button("×", () => {
        if (!locked) {
          picture = null;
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
    picture = selected;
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
  const k = "selection" + windowId,
    entry = (await chrome.storage.session.get(k))[k];
  if (!entry || !api || locked) return;
  await chrome.storage.session.remove(k);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === entry.id && Date.now() - entry.time < 30000)
    await attach(true);
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "session") return;
  if (
    changes.session &&
    session &&
    changes.session.newValue?.access !== session.access
  )
    location.reload();
  if (changes["selection" + windowId]?.newValue && !dialog.open)
    guard(consumeSelection)();
});
async function review({ source, control, action }) {
  const nodes = [
    el("strong", source.url),
    el("div", action.kind + " · " + control.role + " · " + control.name),
    el("div", control.to || ""),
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
    const result = await act(source, action);
    pending = null;
    await read();
    $("status").textContent = result + " · Attach again to continue.";
  } finally {
    lock(false);
  }
}
async function send() {
  if (run || locked) return;
  const prompt = $("ask").value.trim();
  if (!prompt) throw Error("Enter a question or task.");
  const project = $("project"),
    model = {
      instanceId: $("provider").value.trim(),
      model: $("slug").value.trim(),
    };
  let id = $("thread").value;
  if (!id && (!model.instanceId || !model.model))
    throw Error("Enter the provider instance and model ID from T3.");
  if (id && !thread) throw Error("Refresh the thread first.");
  const attached = [...sources];
  lock(true);
  try {
    if (attached.length || picture) {
      if (id && thread.runtimeMode !== "approval-required")
        throw Error(
          "Use a new approval-required conversation for page attachments.",
        );
      const destination =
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
            el("pre", prompt),
            ...attached.flatMap(preview),
            ...(picture ? [previewImage(picture.url)] : []),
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
      compose(prompt, attached),
      picture ? [await api.upload(picture.blob)] : [],
    );
    await api.dispatch(cmd);
    pending = { sources: attached, messageId: cmd.messageId, time: Date.now() };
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
$("ask").onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    guard(send)();
  }
};
$("stop").onclick = guard(async () => {
  if (!run) return;
  const id = run.id;
  if (
    !(await confirm(
      "Interrupt this run?",
      [
        el(
          "div",
          "This stops the current T3 turn, including work started outside Chrome. It cannot undo earlier actions.",
        ),
      ],
      "Interrupt",
    ))
  )
    return;
  if (run?.id !== id) return;
  await api.dispatch({
    type: "run.interrupt",
    threadId: thread.id,
    runId: id,
    commandId: uuid(),
    holdQueue: true,
  });
  await read();
});
$("prompts").onclick = guard(async () => {
  const { prompts = [] } = await chrome.storage.local.get("prompts");
  const items = prompts.map((p) => {
    const row = el("div");
    row.append(
      button(p.slice(0, 40), () => {
        $("ask").value = p;
        dialog.close();
      }),
      button("×", async () => {
        await chrome.storage.local.set({
          prompts: prompts.filter((x) => x !== p),
        });
        dialog.close();
      }),
    );
    return row;
  });
  const draft = $("ask").value.trim();
  if (
    await confirm(
      "Saved prompts",
      [
        el(
          "small",
          "Reusable prompts are saved locally in this Chrome profile.",
        ),
        ...items,
        el("pre", draft || "Type a prompt to save it here."),
      ],
      draft ? "Save current" : "",
    )
  )
    await chrome.storage.local.set({
      prompts: [...new Set([draft, ...prompts])],
    });
});
await guard(async () => {
  windowId = (await chrome.windows.getCurrent()).id;
  session = (await chrome.storage.session.get("session")).session;
  if (session && session.expires > Date.now()) await start();
})();
