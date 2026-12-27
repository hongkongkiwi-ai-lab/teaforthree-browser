import { boardCheckpoint, widgetData, remapWidgets } from "./layout.mjs";
import { accountWrite, chatPrefix } from "./chat-session.js";
// Reconcile edits only when each changed field has a single writer.
export function mergeChoices(base, local, remote) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function merge(a, b, c, key) {
    if (same(a, b)) return c;
    if (same(a, c) || same(b, c)) return b;
    if (key === "saved" && Array.isArray(b) && Array.isArray(c)) {
      const ids = new Set([...(a ?? []), ...b, ...c]);
      return [...ids].filter((id) =>
        merge((a ?? []).includes(id), b.includes(id), c.includes(id)),
      );
    }
    if (
      key === "checked" &&
      Array.isArray(a) &&
      a.length === b?.length &&
      a.length === c?.length
    )
      return a.map((v, i) => merge(v, b[i], c[i]));
    if (
      b &&
      c &&
      typeof b === "object" &&
      typeof c === "object" &&
      !Array.isArray(b) &&
      !Array.isArray(c)
    ) {
      const entries = [];
      for (const k of new Set([
        ...Object.keys(a ?? {}),
        ...Object.keys(b),
        ...Object.keys(c),
      ])) {
        const v = merge(a?.[k], b[k], c[k], k);
        if (v !== undefined) entries.push([k, v]);
      }
      return Object.fromEntries(entries);
    }
    throw Error("Both versions changed the same choice.");
  }
  return merge(base, local, remote);
}
export function mergeLines(base, mine, theirs) {
  const b = base.split("\n"),
    m = mine.split("\n"),
    t = theirs.split("\n");
  if (m.length !== b.length || t.length !== b.length) {
    if (mine === base || mine === theirs) return [theirs];
    if (theirs === base) return [mine];
    return [{ mine, theirs }];
  }
  return m.map((line, i) =>
    line === b[i]
      ? t[i]
      : t[i] === b[i] || line === t[i]
        ? line
        : { mine: line, theirs: t[i] },
  );
}
import { richReply } from "./chat.js";
const host = "app.teaforthree.board";
export async function native(op, fields) {
  const r = await chrome.runtime.sendNativeMessage(host, { ...fields, op });
  if (!r || r.error) throw Error(r?.error || "Tea board service unavailable.");
  return r.value;
}
export const workspacePrefix = (id) => "tea-work:" + id + ":";
const el = (tag, text) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  return n;
};
export function workspace({ context, draft, plan, refresh }) {
  const launcher = document.getElementById("workspace"),
    box = el("dialog"),
    title = el("h2", "Workspace"),
    content = el("section"),
    notice = el("div");
  box.id = "workspacePanel";
  box.setAttribute("aria-label", "Workspace");
  notice.setAttribute("role", "status");
  const action = (label, fn) => {
    const b = el("button", label);
    b.type = "button";
    b.onclick = async () => {
      b.disabled = true;
      notice.textContent = "";
      try {
        await fn();
      } catch (e) {
        notice.textContent = e.message;
      } finally {
        b.disabled = false;
      }
    };
    return b;
  };
  const row = (...nodes) => {
    const n = el("div");
    n.className = "work-row";
    n.append(...nodes);
    return n;
  };
  const field = (label, value = "", multi = false) => {
    const n = el(multi ? "textarea" : "input");
    n.placeholder = label;
    n.setAttribute("aria-label", label);
    n.value = value;
    return n;
  };
  const dock = action("Dock", () => {
    box.classList.toggle("docked");
    dock.textContent = box.classList.contains("docked") ? "Expand" : "Dock";
    if (box.matches(":modal")) {
      box.close();
      box.show();
    } else if (!box.classList.contains("docked")) {
      box.close();
      box.showModal();
    }
    document.body.classList.toggle(
      "workspace-open",
      box.classList.contains("docked"),
    );
  });
  box.append(
    row(
      dock,
      title,
      action("Close", () => box.close()),
    ),
    notice,
    content,
  );
  document.body.append(box);
  let watchPreview,
    generation = 0;
  box.addEventListener("close", () => {
    if (box.open) return;
    document.body.classList.remove("workspace-open");
    box.classList.remove("docked");
    dock.textContent = "Dock";
    clearInterval(watchPreview);
    generation++;
  });
  let account,
    remember,
    records = {},
    db,
    prefix,
    active = "",
    revision = 0;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (!db || area !== (remember ? "local" : "session")) return;
    for (const [k, change] of Object.entries(changes))
      if (k.startsWith(prefix)) {
        if (change.newValue) records[k] = change.newValue;
        else delete records[k];
      }
  });
  const key = () => prefix + JSON.stringify([context().project, context().id]);
  async function load(session) {
    account = session.id;
    remember = !!session.remember;
    db = session.remember ? chrome.storage.local : chrome.storage.session;
    prefix = workspacePrefix(session.id);
    records = Object.fromEntries(
      Object.entries(await db.get(null)).filter(([k]) => k.startsWith(prefix)),
    );
  }
  function order(items) {
    const meta = (t) =>
      records[prefix + JSON.stringify([t.projectId, t.id])] || {};
    return items
      .sort(
        (a, b) =>
          Number(!!meta(b).pin) - Number(!!meta(a).pin) ||
          (meta(a).folder || "").localeCompare(meta(b).folder || "") ||
          b.updatedAt?.localeCompare(a.updatedAt) ||
          0,
      )
      .map((t) => {
        const r = meta(t);
        return new Option(
          (r.pin ? "★ " : "") + (r.folder ? r.folder + " / " : "") + t.title,
          t.id,
        );
      });
  }
  async function show(seed, initial = {}, incoming) {
    const c = context();
    if (!db || c.busy) throw Error("Wait for the current turn to finish.");
    const k = key();
    const latest = await db.get([
      k,
      prefix + JSON.stringify([c.project, "notes"]),
    ]);
    if (k !== key()) return;
    const rec = latest[k] || {},
      projectKey = prefix + JSON.stringify([c.project, "notes"]);
    const token = ++generation;
    clearInterval(watchPreview);
    const current = () => token === generation && box.open && k === key();
    active = k;
    notice.textContent = "";
    content.replaceChildren();
    if (!box.open) box.showModal();
    const note = field("Project memory", latest[projectKey]?.text || "", true);
    const save = async (patch) => {
      if (k !== key()) throw Error("Conversation changed. Reopen Workspace.");
      await accountWrite(account, remember, async () => {
        const fresh = (await db.get(k))[k] || {};
        if (
          ("body" in patch && fresh.body !== rec.body) ||
          ("remote" in patch && fresh.remote !== rec.remote)
        )
          throw Error(
            "Another window changed this board. Copy your edits and reopen Workspace.",
          );
        if (
          "choices" in patch &&
          JSON.stringify(fresh.choices) !== JSON.stringify(rec.choices)
        )
          throw Error(
            "Another window changed the choices. Reopen Workspace before saving.",
          );
        const merged = { ...fresh, ...patch };
        await db.set({ [k]: merged });
        Object.assign(rec, patch);
        if (!("body" in patch) && fresh.body !== rec.body)
          notice.textContent =
            "The board changed in another window. Reopen Workspace.";
      });
      records[k] = (await db.get(k))[k] || {};
      refresh();
    };
    const notes = el("details");
    notes.append(
      el("summary", "Project memory"),
      el("small", "Only added to a message when you choose Add to draft."),
      note,
      row(
        action("Save memory", async () => {
          await accountWrite(account, remember, async () => {
            if (
              (await db.get(projectKey))[projectKey]?.text !==
              latest[projectKey]?.text
            )
              throw Error(
                "Notes changed in another window. Copy your edits and reopen.",
              );
            await db.set({ [projectKey]: { text: note.value } });
            latest[projectKey] = { text: note.value };
          });
          records[projectKey] = { text: note.value };
          notice.textContent = "Saved for this project.";
        }),
        action("Add to draft", () => {
          if (note.value) {
            box.close();
            draft(note.value);
          }
        }),
      ),
    );
    content.append(
      el(
        "small",
        c.remember
          ? "Stored on this device until cleared."
          : "Local changes last for this Chrome session.",
      ),
      notes,
    );
    const manage = el("details"),
      list = el("div");
    manage.append(el("summary", "Storage and shared boards"), list);
    manage.ontoggle = async () => {
      if (!manage.open) return;
      list.replaceChildren();
      try {
        const prefixChat = chatPrefix(account);
        for (const [name, area, match] of [
          [
            "conversation drafts and private fields",
            chrome.storage.session,
            (k) =>
              k.startsWith(prefixChat) &&
              !k.startsWith(prefixChat + "widgets:"),
          ],
          [
            "chat widget choices",
            db,
            (k) =>
              k.startsWith(prefixChat + "widgets:") &&
              !k.startsWith(prefixChat + "widgets:library:"),
          ],
          [
            "bookmarks, branch links and reading settings",
            db,
            (k) => k.startsWith(prefixChat + "widgets:library:"),
          ],
          ["boards and project notes", db, (k) => k.startsWith(prefix)],
        ]) {
          const keys = Object.keys(await area.get(null)).filter(match);
          const count = keys.length ? await area.getBytesInUse(keys) : 0;
          list.append(el("p", name + " · " + Math.ceil(count / 1024) + " KB"));
          if (keys.length && name !== "boards and project notes")
            list.append(
              action("Clear " + name, async () => {
                if (
                  !window.confirm(
                    "Clear " +
                      name +
                      " across all windows for this connection? Tea will reload.",
                  )
                )
                  return;
                await area.remove(keys);
                await chrome.storage.session.set({
                  ["tea-reset:" + account]: Date.now(),
                });
              }),
            );
        }
        list.append(
          action("Clear project memory", async () => {
            if (!window.confirm("Delete this project's saved note?")) return;
            await db.remove(projectKey);
            delete latest[projectKey];
            note.value = "";
          }),
        );
        list.append(
          el(
            "p",
            "Shared boards on this Mac include other connections. Revoking a board deletes its shared copy for every agent.",
          ),
        );
        list.append(
          action("List shared boards", async () => {
            if (
              !(await chrome.permissions.request({
                permissions: ["nativeMessaging"],
              }))
            )
              throw Error("Native messaging permission needed.");
            const rows = await native("list", {});
            const results = el("div");
            if (!rows.length) results.append(el("p", "No shared boards."));
            for (const item of rows) {
              const entry = row(
                el(
                  "span",
                  item.title +
                    " · " +
                    item.id.slice(0, 8) +
                    " · " +
                    new Date(item.updated).toLocaleString(),
                ),
                action("Revoke", async () => {
                  if (
                    !window.confirm(
                      "Delete the shared copy of " +
                        item.title +
                        " (" +
                        item.id.slice(0, 8) +
                        ")?",
                    )
                  )
                    return;
                  await native("revoke", { id: item.id });
                  await accountWrite(account, remember, async () => {
                    for (const [key, r] of Object.entries(await db.get(null)))
                      if (key.startsWith(prefix) && r.remote === item.id)
                        await db.set({
                          [key]: {
                            ...r,
                            remote: null,
                            base: null,
                            published: null,
                          },
                        });
                  });
                  entry.remove();
                  if (item.id === rec.remote) await show(board.value);
                }),
              );
              results.append(entry);
            }
            list.querySelector(".shared-list")?.remove();
            results.className = "shared-list";
            list.append(results);
          }),
        );
      } catch (e) {
        notice.textContent = e.message;
      }
    };
    content.append(manage);
    if (!c.id) {
      content.append(
        el("p", "Open a conversation to pin it, organize it or share a board."),
      );
      return;
    }
    const folder = field("Folder", rec.folder);
    folder.maxLength = 50;
    const pin = action(rec.pin ? "Unpin" : "Pin", async () => {
      await save({ pin: !rec.pin });
      pin.textContent = rec.pin ? "Unpin" : "Pin";
    });
    let localBody = rec.body ?? "",
      localWidgets = rec.choices ?? {};
    if (seed !== undefined && Object.keys(initial).length) {
      localWidgets = {
        ...remapWidgets(localBody, seed, localWidgets),
        ...initial,
      };
      localBody = seed;
    }
    const privateFields = new Map();
    const privateStore = {
      getItem: (k) => privateFields.get(k),
      setItem: (k, v) => privateFields.set(k, v),
    };
    const board = field("Board Markdown", seed ?? rec.body ?? "", true),
      preview = el("section"),
      history = el("select");
    board.maxLength = 64000;
    board.rows = 8;
    history.setAttribute("aria-label", "Board history");
    function versions() {
      history.replaceChildren(
        new Option("Restore an earlier version", ""),
        ...(rec.history ?? []).map(
          (x, i) => new Option(new Date(x.time).toLocaleString(), String(i)),
        ),
      );
    }
    versions();
    history.onchange = () => {
      if (history.value !== "") {
        board.value = rec.history[history.value].text;
        preview.replaceChildren();
        privateFields.clear();
      }
    };
    const localFor = (body) => remapWidgets(localBody, body, localWidgets);
    const snapshot = () => ({
      choices: localFor(board.value),
      body: board.value,
      history:
        rec.body && rec.body !== board.value
          ? [
              { text: rec.body, time: Date.now() },
              ...(rec.history || []),
            ].slice(0, 5)
          : rec.history || [],
    });
    let baseline,
      shared = null,
      busy = false,
      dirty = false,
      previewId = 0;
    async function flush() {
      if (busy || !current()) return;
      busy = true;
      try {
        while (dirty && shared?.widgets) {
          dirty = false;
          const target = shared;
          const sent = structuredClone(target.widgets);
          let saved;
          try {
            saved = await native("widgets", {
              id: target.id,
              revision: target.revision,
              state: JSON.stringify(sent),
            });
          } catch (e) {
            const fresh = await native("read", { id: target.id });
            if (
              !fresh.widgets ||
              fresh.body !== target.body ||
              fresh.revision === target.revision ||
              !current()
            )
              throw e;
            const merged = mergeChoices(
              baseline,
              target.widgets,
              fresh.widgets,
            );
            saved = await native("widgets", {
              id: target.id,
              revision: fresh.revision,
              state: JSON.stringify(merged),
            });
            if (dirty)
              throw Error("New changes during merge. Review the latest board.");
            target.widgets = saved.widgets;
            previewBoard();
          }
          if (target !== shared) return;
          baseline = structuredClone(saved.widgets);
          target.revision = saved.revision;
          if (!current()) continue;
          revision = saved.revision;
          status.textContent = "Widget changes synced · Revision " + revision;
        }
      } catch (e) {
        if (shared) {
          localWidgets = structuredClone(shared.widgets);
          localBody = shared.body;
        }
        shared = null;
        if (!current()) return;
        preview.replaceChildren();
        notice.textContent =
          "Changes not synced. " + e.message + " Use Check T3.";
      } finally {
        busy = false;
      }
    }
    let priorPreview;
    const previewBoard = () => {
      const target = shared,
        seq = ++previewId,
        body = board.value;
      if (priorPreview !== body) privateFields.clear();
      priorPreview = body;
      const live = target?.widgets && body === target.body;
      if (!live) {
        localWidgets = localFor(body);
        localBody = body;
      }
      const store = live
        ? {
            privateStore,
            getItem(key) {
              return JSON.stringify(
                target.widgets[key.split(":").at(-1)] || {},
              );
            },
            setItem(key, value) {
              if (
                !current() ||
                target !== shared ||
                seq !== previewId ||
                board.value !== body
              )
                return;
              const index = key.split(":").at(-1);
              const data = JSON.parse(value);
              delete data.prices;
              if (
                JSON.stringify(target.widgets[index] || {}) ===
                JSON.stringify(data)
              )
                return;
              target.widgets[index] = data;
              dirty = true;
              flush();
            },
          }
        : {
            privateStore,
            getItem: (key) =>
              JSON.stringify(localWidgets[key.split(":").at(-1)] ?? {}),
            setItem: (key, value) => {
              if (seq !== previewId || body !== board.value) return;
              const item = JSON.parse(value);
              delete item.prices;
              localWidgets[key.split(":").at(-1)] = item;
              notice.textContent =
                "Choose Save locally to keep these selections.";
            },
          };
      preview.replaceChildren(
        el(
          "small",
          live ? "Live · choices and progress sync to T3" : "Local preview",
        ),
        richReply(
          body.slice(0, 64000),
          k,
          (value) => {
            box.close();
            draft(value);
          },
          undefined,
          store,
        ),
      );
    };
    board.addEventListener("input", () => {
      privateFields.clear();
      preview.replaceChildren();
    });
    const actions = row(
      action("Use current draft", () => {
        const value = document.getElementById("ask").value;
        if (value) {
          board.value = value;
          preview.replaceChildren();
          privateFields.clear();
        } else notice.textContent = "The message draft is empty.";
      }),
      action("Preview", previewBoard),
      action("Save locally", async () => {
        await save(snapshot());
        versions();
        notice.textContent = "Saved on this device.";
      }),
      action("Add to draft", () => {
        if (board.value) {
          box.close();
          draft(board.value);
        }
      }),
    );
    const transfer = el("details"),
      file = el("input"),
      review = el("section");
    file.type = "file";
    file.accept = ".json,application/json";
    file.setAttribute("aria-label", "Import Tea board or choices");
    transfer.append(
      el("summary", "Transfer between devices"),
      el(
        "small",
        "Exports include board text and progress. Keep the file private. Imports require review. No credentials, task grants or private form entries are included.",
      ),
      el(
        "small",
        "A conversation checkpoint shares text and choices with T3 and its provider when sent. Anyone with this conversation can read it.",
      ),
      action("Draft checkpoint in conversation", () => {
        if (!current() || busy || context().busy)
          throw Error("Wait for sync and the current turn to finish.");
        if (c.thread?.runtimeMode !== "approval-required")
          throw Error("Use a supervised conversation.");
        if (document.getElementById("ask")?.value.trim() || context().attached)
          throw Error("Send or clear the current draft and attachments first.");
        const body = board.value;
        const message = boardCheckpoint(
          body,
          shared?.body === body && shared.widgets
            ? shared.widgets
            : localFor(body),
        );
        box.close();
        draft(message);
      }),
      action("Download board", () => {
        const body = board.value;
        if (!body.trim() || body.length > 64000)
          throw Error("Enter a board with up to 64,000 characters.");
        const widgets =
          shared?.body === body && shared.widgets
            ? shared.widgets
            : localFor(body);
        const data = JSON.stringify({ format: "tea-board", body, widgets });
        const a = el("a");
        a.href = URL.createObjectURL(
          new Blob([data], { type: "application/json" }),
        );
        a.download = "tea-board.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      }),
      file,
      review,
    );
    file.onchange = async () => {
      const input = file.files[0];
      file.value = "";
      review.replaceChildren();
      if (!input) return;
      try {
        if (input.size > 512000) throw Error("Board file is too large.");
        reviewTransfer(JSON.parse(await input.text()));
      } catch (e) {
        notice.textContent = e.message;
      }
    };
    function reviewTransfer(data) {
      try {
        if (!current()) return;
        const patch = data.format === "tea-choices";
        if (patch) {
          if (
            !shared?.widgets ||
            shared.id !== data.id ||
            data.revision !== revision
          )
            throw Error(
              "Check T3 and export choices from the current board revision.",
            );
        } else if (
          data.format !== "tea-board" ||
          typeof data.body !== "string" ||
          !data.body.trim() ||
          data.body.length > 64000
        )
          throw Error("Choose a Tea board file.");
        const body = patch ? shared.body : data.body;
        const state = widgetData(JSON.stringify(data.widgets), body);
        review.append(
          el("pre", body + "\n\n" + state),
          action(
            patch ? "Apply reviewed shared choices" : "Load local copy",
            async () => {
              if (patch) {
                if (
                  !current() ||
                  busy ||
                  !shared?.widgets ||
                  shared.id !== data.id ||
                  data.revision !== revision
                )
                  throw Error("Board changed. Review again.");
                await native("widgets", { id: data.id, revision, state });
                await pull();
              } else {
                if (rec.remote)
                  throw Error(
                    "Open an unshared conversation to import a board.",
                  );
                if (
                  board.value &&
                  !window.confirm("Replace the editor contents with this file?")
                )
                  return;
                localBody = board.value = body;
                localWidgets = JSON.parse(state);
                privateFields.clear();
                previewBoard();
                notice.textContent =
                  "Imported for review. Save locally to keep this board.";
              }
              review.replaceChildren();
            },
          ),
        );
      } catch (e) {
        notice.textContent = e.message;
      }
    }
    const inbox = el("div"),
      share = el("details"),
      status = el("small");
    share.open = !!rec.remote;
    share.append(
      el("summary", "Share with T3 tools"),
      el(
        "p",
        "The board title and text become available to agents using Tea MCP on this Mac until you revoke access. Browser requests need your approval. Disconnecting alone does not delete shared boards.",
      ),
      status,
    );
    let conflict = false;
    async function pull(auto = false) {
      if (busy) return;
      const prior = revision;
      const remote = await native("read", { id: rec.remote });
      if (
        !current() ||
        busy ||
        revision !== prior ||
        (auto && prior === remote.revision)
      )
        return;
      shared = remote;
      baseline = structuredClone(remote.widgets);
      dirty = false;
      if (board.value === remote.body && remote.widgets) previewBoard();
      else if (preview.childElementCount) preview.replaceChildren();
      revision = remote.revision;
      status.textContent = "Revision " + revision + " · " + remote.title;
      inbox.replaceChildren();
      inbox.append(
        el(
          "small",
          "Optional live sync shares board selections, job stages, flashcard position and checklist or task progress. Fields, recorded prices and drafts stay private. Unique matching rows keep their progress after edits. Check changed or duplicate rows.",
        ),
        action(
          remote.widgets
            ? "Stop sync and clear shared selections"
            : "Enable live widget sync",
          async () => {
            if (busy) return;
            await native("sync", {
              id: remote.id,
              revision,
              enabled: !remote.widgets,
            });
            await pull();
          },
        ),
      );
      conflict =
        remote.body !== board.value &&
        (rec.base !== undefined
          ? remote.body !== rec.base
          : remote.revision !== rec.published);
      if (remote.body !== board.value) {
        const view = el("details");
        view.append(
          el("summary", "Compare T3 version"),
          el("pre", remote.body),
          action("Keep my edits for publishing", () => {
            conflict = false;
            notice.textContent = "Ready to publish your version.";
          }),
          action("Load T3 version", () => {
            conflict = false;
            board.value = remote.body;
            previewBoard();
            view.remove();
          }),
        );
        if (typeof rec.base === "string") {
          const merge = mergeLines(rec.base, board.value, remote.body);
          const original = board.value;
          const choices = new Map();
          merge.forEach((line, i) => {
            if (typeof line === "string") return;
            const pick = el("select");
            pick.setAttribute("aria-label", "Choose change " + (i + 1));
            pick.append(
              new Option("Choose version", ""),
              new Option("My edit", "mine"),
              new Option("T3 edit", "theirs"),
              new Option("Both", "both"),
            );
            view.append(
              el("pre", "Mine · " + line.mine + "\nT3 · " + line.theirs),
              pick,
            );
            choices.set(i, pick);
          });
          view.append(
            action("Merge into editor", () => {
              if (original !== board.value)
                throw Error("Check T3 again to include your latest edits.");
              if ([...choices.values()].some((p) => !p.value))
                throw Error("Choose a version for each conflict.");
              const merged = merge
                .map((line, i) =>
                  typeof line === "string"
                    ? line
                    : choices.get(i).value === "both"
                      ? line.mine + "\n" + line.theirs
                      : line[choices.get(i).value],
                )
                .join("\n");
              if (merged.length > 64000)
                throw Error("Merged board exceeds 64,000 characters.");
              board.value = merged;
              privateFields.clear();
              conflict = false;
              previewBoard();
              notice.textContent = "Review the merged board before publishing.";
            }),
          );
        }
        inbox.append(view);
      }
      if (
        remote.widgets &&
        remote.body === board.value &&
        Object.keys(localFor(board.value)).length
      ) {
        inbox.append(
          action("Review local choices", () => {
            const state = widgetData(
              JSON.stringify(localFor(board.value)),
              remote.body,
            );
            const rev = revision;
            inbox.append(
              el("pre", state),
              action("Replace shared choices", async () => {
                if (revision !== rev || remote.body !== board.value)
                  throw Error("Check T3 before trying again.");
                await native("widgets", {
                  id: remote.id,
                  revision: rev,
                  state,
                });
                await pull();
              }),
            );
          }),
        );
      }
      if (remote.request) {
        inbox.append(
          el("strong", "Browser request"),
          el("pre", remote.request),
          row(
            action("Review tabs", async () => {
              if (!c.thread || c.thread.runtimeMode !== "approval-required")
                throw Error("Use a supervised conversation.");
              box.close();
              await plan(remote.request, c.thread);
            }),
            action("Dismiss", async () => {
              await native("dismiss", {
                id: remote.id,
                revision: remote.revision,
              });
              await pull();
            }),
          ),
        );
      }
      launcher.querySelector("span").textContent = "Workspace";
    }
    const link = action("Share this board", async () => {
      if (!c.thread) throw Error("Refresh the conversation first.");
      if (!board.value.trim())
        throw Error("Write or paste the text to share first.");
      if (
        !(await chrome.permissions.request({
          permissions: ["nativeMessaging"],
        }))
      )
        throw Error("Local board access was declined.");
      const remote = await native("share", {
        title: (c.thread.title || "Tea conversation").slice(0, 160),
        body: board.value,
      });
      try {
        await save({
          ...snapshot(),
          remote: remote.id,
          published: remote.revision,
          base: remote.body,
        });
      } catch (e) {
        await native("revoke", { id: remote.id });
        throw e;
      }
      await show();
    });
    if (rec.remote)
      share.append(
        row(
          action("Check T3", pull),
          action("Publish edits", async () => {
            if (conflict)
              throw Error(
                "Compare the T3 version and choose which version to keep first.",
              );
            if (busy) throw Error("Wait for widget sync before publishing.");
            if (!revision) throw Error("Check T3 before publishing.");
            const r = await native("update", {
              id: rec.remote,
              revision,
              body: board.value,
            });
            revision = r.revision;
            await save({ ...snapshot(), published: revision, base: r.body });
            versions();
            await pull();
          }),
          action("Revoke and delete shared copy", async () => {
            await native("revoke", { id: rec.remote });
            await save({ remote: null, base: null, published: null });
            await show(board.value);
          }),
        ),
        inbox,
      );
    else share.append(link);
    content.append(
      row(
        pin,
        folder,
        action("Move", () => save({ folder: folder.value.trim() })),
      ),
      el("strong", "Conversation board"),
      board,
      actions,
      history,
      transfer,
      share,
      preview,
      action("Clear local board and history", async () => {
        if (rec.remote) throw Error("Revoke the shared copy first.");
        await save({ body: "", history: [], choices: {}, base: null });
        await show();
      }),
    );
    revision = 0;
    if (seed !== undefined && !rec.remote) previewBoard();
    if (rec.remote) {
      try {
        await pull();
      } catch (e) {
        notice.textContent = e.message;
        if (e.message.includes("unavailable or revoked"))
          inbox.append(
            action("Detach missing shared copy", async () => {
              await save({ remote: null, base: null, published: null });
              await show(board.value);
            }),
          );
      }
      if (current())
        watchPreview = setInterval(() => {
          if (current() && !document.hidden && shared?.widgets)
            pull(true).catch((e) => {
              if (!current()) return;
              notice.textContent = e.message;
              shared = null;
              preview.replaceChildren();
            });
        }, 3500);
    }
    if (incoming && current()) {
      transfer.open = true;
      reviewTransfer(incoming);
      transfer.scrollIntoView({ block: "nearest" });
    }
  }
  launcher.onclick = () =>
    show().catch((e) => (notice.textContent = e.message));
  let checking = false;
  setInterval(async () => {
    if (!db || document.hidden || box.open || checking) return;
    const k = key(),
      r = records[k];
    if (!r?.remote) return;
    checking = true;
    try {
      const b = await native("read", { id: r.remote });
      if (key() === k)
        launcher.querySelector("span").textContent = b.request
          ? "Review request"
          : b.revision !== revision || active !== k
            ? "Workspace •"
            : "Workspace";
    } catch {
    } finally {
      checking = false;
    }
  }, 15000);
  return {
    show,
    load,
    order,
    reset() {
      if (box.open) box.close();
      launcher.querySelector("span").textContent = "Workspace";
      active = "";
      revision = 0;
    },
  };
}
