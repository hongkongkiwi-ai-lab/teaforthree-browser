import { includeFrames, tabChooser } from "./sources.js";
import {
  actionGroups,
  taskList,
  snapshot,
  inject,
  prefix,
  delta,
} from "./engine.js";
import { allow } from "../rules.js";
import { extraTools, recipes, siteRecipe } from "./tools.js";
export function mountTasks(bridge) {
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const row = (...items) => {
    const n = el("div", null, "task-row");
    n.append(...items);
    return n;
  };
  const field = (name, value = "", type = "text") => {
    const n = el(type === "area" ? "textarea" : "input");
    n.placeholder = name;
    n.setAttribute("aria-label", name);
    if (type !== "area") n.type = type;
    n.value = value;
    return n;
  };
  const label = (text, input) => {
    const l = el("label");
    l.append(input, el("span", text));
    return l;
  };
  const hint = (text) => el("small", text);
  const dialog = el("dialog"),
    body = el("section"),
    heading = el("h2"),
    notice = el("div");
  const report = (e) => {
    (dialog.open ? notice : $("status")).textContent = e?.message || e;
  };
  const button = (name, fn, cls) => {
    const b = el("button", name, cls);
    b.type = "button";
    b.onclick = async () => {
      if (b.disabled) return;
      b.disabled = true;
      notice.textContent = "";
      try {
        await fn();
      } catch (e) {
        report(e);
      } finally {
        b.disabled = false;
      }
    };
    return b;
  };
  let shown = null,
    route = "",
    revision = 0;
  const show = (name, ...nodes) => {
    route = name;
    notice.textContent = "";
    heading.textContent = name;
    body.replaceChildren(...nodes);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  };
  dialog.id = "tasks";
  heading.id = "tasks-title";
  dialog.setAttribute("aria-labelledby", heading.id);
  notice.setAttribute("role", "status");
  dialog.append(
    row(
      heading,
      button("Close", () => dialog.close()),
    ),
    body,
    notice,
  );
  document.body.append(dialog);
  const css = el("link");
  css.rel = "stylesheet";
  css.href = "agent/panel.css";
  document.head.append(css);
  const active = async () =>
    (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  const account = () => bridge.session()?.id;
  const list = () => taskList(account());
  const send = async (event, data = {}) => {
    const r = await chrome.runtime.sendMessage({
      type: "tea-agent",
      event,
      account: account(),
      ...data,
    });
    if (!r?.ok)
      throw Error(r?.error || "Task unavailable. Reopen the task list.");
    return r.value;
  };
  const ui = {
    el,
    row,
    field,
    label,
    hint,
    show,
    button,
    dialog,
    report,
    active,
    account,
    bridge,
    home,
    send,
  };
  const extra = extraTools(ui);
  const launcher = button("Tasks", home);
  launcher.id = "taskLauncher";
  const launcherLabel = launcher.firstChild;
  $("tea-bar").append(bridge.withIcon("list-checks", launcher));
  const activity = $("taskActivity");
  activity.onclick = () => launcher.click();
  const peek = button("Page ideas", async () => {
    const t = await active();
    await extra.ideas(t);
  });
  peek.id = "pageIdeas";
  const peekLabel = peek.firstChild;
  bridge.starter("lightbulb", peek);
  const update = async () => {
    const t = await active().catch(() => null);
    peekLabel.textContent = siteRecipe(t?.url)?.title || "Page ideas";
    if (!account()) {
      launcherLabel.textContent = "Tasks";
      activity.hidden = true;
      return;
    }
    const tasks = await list();
    const n = tasks.filter(
      (j) => !["done", "stopped", "expired"].includes(j.status),
    ).length;
    launcherLabel.textContent = n ? "Tasks · " + n : "Tasks";
    activity.hidden = !n;
    activity.textContent = launcherLabel.textContent;
    if (!dialog.open) return;
    if (route === "Browser tasks") await home();
    else if (route === "Task progress" && shown) {
      const j = tasks.find((j) => j.id === shown);
      if (j && revision !== j.updated) detail(j);
    }
  };
  chrome.storage.onChanged.addListener((changes, area) => {
    if (
      area === "session" &&
      Object.keys(changes).some(
        (k) => k.startsWith(prefix) || k.startsWith("tea-inbox:"),
      )
    )
      update().catch(report);
  });
  chrome.tabs.onActivated.addListener(() => update().catch(report));
  chrome.tabs.onUpdated.addListener((_, change, tab) => {
    if (tab.active && (change.url || change.status === "complete"))
      update().catch(report);
  });
  async function home() {
    if (!account()) throw Error("Connect to T3 first.");
    const tasks = await list();
    const waiting = await extra.inbox();
    show(
      "Browser tasks",
      button("New task", () => plan($("ask").value), "primary"),
      hint(
        "Alt+Shift+P pauses browser tasks in this window. A T3 turn already sent may finish.",
      ),
      ...waiting,
      row(
        button("Page ideas", async () => extra.ideas(await active())),
        button("Skills", extra.skills),
        button("Rewrite", extra.rewrite),
        button("T3 bridge", extra.bridgePanel),
        button("Schedules", extra.schedule),
        button("Data controls", extra.retention),
      ),
      ...(tasks.length
        ? [
            el("strong", "This browser session"),
            ...tasks.map((j) =>
              button(
                j.status + " · " + j.goal.slice(0, 90),
                () => detail(j),
                "task-item",
              ),
            ),
          ]
        : [
            hint(
              "Start with a goal. Choose tabs, review the evidence and approve a plan. You can close the sidebar during research.",
            ),
          ]),
    );
  }
  async function plan(initial = "", preset, sourceThread) {
    const tabs = (await chrome.tabs.query({ currentWindow: true })).filter(
      (t) => /^https?:/.test(t.url || ""),
    );
    const bound = preset?.target;
    if (bound) {
      const match = tabs.find((t) => t.id === bound.id && t.url === bound.url);
      if (!match)
        throw Error(
          "The bound tab moved or closed. Reconnect the listener in its window.",
        );
      await inject(match, "identity", {}, bound.doc);
    }
    const goal = field(
        "What should Tea do?",
        initial || preset?.goal || "",
        "area",
      ),
      {
        options,
        checks,
        selected: chosen,
      } = await tabChooser(tabs, ui, bound, preset?.ids);
    const frames = field("Include embedded pages", "", "checkbox");
    frames.checked = !!preset?.frames;
    const viewport = field("Current viewport only", "", "checkbox");
    viewport.checked = !!preset?.viewport;
    const actions = field("Allow reviewed actions", "", "checkbox"),
      limit = field("Turn budget", "6", "number");
    const minutes = el("select");
    minutes.setAttribute("aria-label", "Time limit");
    for (const m of [5, 10, 15, 30]) minutes.add(new Option(m + " minutes", m));
    minutes.value = String(preset?.minutes || 30);
    const revise = () =>
      plan(
        goal.value,
        {
          ...preset,
          ids: chosen().map((t) => t.id),
          minutes: +minutes.value,
          frames: frames.checked,
          viewport: viewport.checked,
          actions: actions.checked,
          limit: limit.value,
        },
        sourceThread,
      );
    actions.checked = !!preset?.actions;
    limit.value = preset?.limit || 6;
    limit.min = 1;
    limit.max = 16;
    const owner = account(),
      project = $("project").value,
      model = sourceThread?.modelSelection || {
        instanceId: $("provider").value.trim(),
        model: $("slug").value.trim(),
      };
    const destination =
      (bridge.session().name || bridge.session().label) +
      " · " +
      $("project").selectedOptions[0]?.text +
      " · " +
      model.model +
      " · " +
      (sourceThread?.title || "New T3 thread");
    const onPlan = async () => {
      const selected = checks.filter((x) => x.c.checked);
      if (
        !goal.value.trim() ||
        goal.value.length > 4000 ||
        selected.length < 1 ||
        selected.length > 8 ||
        !Number.isInteger(+limit.value) ||
        +limit.value < 1 ||
        +limit.value > 16
      )
        throw Error("Enter a goal, select 1–8 tabs and allow 1–16 turns.");
      const pages = [];
      for (const { t } of selected) {
        try {
          const page = await snapshot(t, viewport.checked);
          if (t.id === bound?.id && page.doc !== bound.doc)
            throw Error("The bound document changed. Reconnect the listener.");
          if (frames.checked) await includeFrames(t, page);
          pages.push(page);
        } catch (e) {
          throw Error(
            new URL(t.url).hostname +
              " · " +
              e.message +
              " Use the teacup on this tab to grant access.",
          );
        }
      }
      const restrictions = el("details");
      restrictions.append(el("summary", "Limit actions and tabs"));
      const groups = actionGroups.map(([name, kinds]) => {
        const c = field(name, "", "checkbox");
        c.checked = true;
        restrictions.append(label(name, c));
        return { c, kinds };
      });
      const targets = pages.map((p, i) => {
        const name =
          "Allow actions on [" + (i + 1) + "] " + new URL(p.location).origin;
        const c = field(name, "", "checkbox");
        c.checked = true;
        restrictions.append(label(name, c));
        return { c, id: p.id, origin: new URL(p.location).origin };
      });
      const editors = pages.map((p, i) => {
        const text = field("Source " + (i + 1), p.text, "area");
        const card = el("details");
        card.open = i === 0;
        card.append(
          el("summary", i + 1 + " · " + p.title),
          hint(
            p.url +
              " · " +
              p.text.length +
              " characters" +
              (p.partial ? " · limited" : "") +
              " · " +
              (p.frameSummary || p.frames + " frames omitted"),
          ),
          text,
        );
        if (actions.checked)
          card.append(el("pre", JSON.stringify(p.controls, null, 2)));
        return { card, text };
      });
      show(
        "Review task plan",
        el("strong", goal.value),
        hint(destination),
        hint(
          "1. Read the first reviewed page.\n2. Let T3 request other checked snapshots as needed.\n3. " +
            (actions.checked
              ? "Ask before each browser interaction. Review the result before continuing."
              : "Return a sourced answer without changing pages."),
        ),
        hint(
          "Limit · " +
            limit.value +
            " T3 turns or " +
            minutes.value +
            " minutes. Page text, titles, paths and any control labels go to this provider. It can retain data, use independent tools and incur charges. Remove sensitive material first.",
        ),
        ...(actions.checked
          ? [
              restrictions,
              hint(
                "Only checked actions on the selected tabs and origins can be proposed. New tabs are read-only. Site rules still apply.",
              ),
            ]
          : []),
        ...editors.map((x) => x.card),
        row(
          button("Edit plan", revise),
          button(
            "Approve plan",
            async () => {
              if (project !== $("project").value || owner !== account())
                throw Error("Destination changed.");
              for (const [i, p] of pages.entries()) {
                p.text = editors[i].text.value.slice(0, 30000);
                if (!actions.checked || !targets[i].c.checked) p.controls = [];
              }
              const id = await send("start", {
                plan: {
                  account: account(),
                  goal: goal.value,
                  project,
                  model,
                  thread: sourceThread?.id,
                  pages,
                  limit: +limit.value,
                  actions: actions.checked,
                  minutes: +minutes.value,
                  scope: actions.checked
                    ? {
                        kinds: groups
                          .filter((g) => g.c.checked)
                          .flatMap((g) => g.kinds),
                        targets: targets
                          .filter((t) => t.c.checked)
                          .map(({ id, origin }) => ({ id, origin })),
                      }
                    : null,
                },
              });
              if (
                initial &&
                $("ask")
                  .value.trim()
                  .replace(/^@(?:browser|chrome)\s*/i, "") === initial
              )
                $("ask").value = "";
              const fresh = (await list()).find((j) => j.id === id);
              if (fresh) detail(fresh);
            },
            "primary",
          ),
        ),
      );
    };
    show(
      "New browser task",
      goal,
      hint(destination),
      el(
        "strong",
        bound ? "Bound tab and optional sources" : "Tabs in this window",
      ),
      options,
      hint(
        "Click the teacup on each site to grant access. Listing all titles requires the optional tabs permission.",
      ),
      row(
        button("List all titles", async () => {
          if (await chrome.permissions.request({ permissions: ["tabs"] }))
            await revise();
        }),
        button("Enable groups", async () => {
          if (await chrome.permissions.request({ permissions: ["tabGroups"] }))
            report("New task tabs will be grouped.");
        }),
      ),
      label("Only capture text elements intersecting the viewport", viewport),
      label(
        "Include visible same-origin embedded pages in the initial review",
        frames,
      ),
      label("Allow T3 to propose reviewed browser actions", actions),
      row(label("Maximum model turns", limit), label("Time limit", minutes)),
      row(button("Back", home), button("Review plan", onPlan, "primary")),
    );
  }
  function detail(j) {
    shown = j.id;
    revision = j.updated;
    const p = j.pages[j.index || 0],
      nodes = [];
    const control = async (event, payload) => {
      await send(event, { id: j.id, payload });
      const next = (await list()).find((n) => n.id === j.id);
      if (next) detail(next);
      else await home();
    };
    const open = async (page) => {
      const t = await chrome.tabs.get(page.id);
      if (t.url !== page.location)
        throw Error("This tab has moved. Review the destination in Chrome.");
      await chrome.tabs.update(page.id, { active: true });
    };
    if (j.status === "review") {
      const a = j.action,
        target = p.controls.find((c) => c.id === a.id);
      nodes.push(
        el("strong", "Proposed " + a.kind),
        el(
          "pre",
          [
            p.url,
            target?.label,
            target?.to,
            target?.parameters
              ? "Additional query or fragment on the original link"
              : null,
            a.kind === "drag"
              ? p.controls.find((c) => c.id === a.value)?.label
              : a.value,
          ]
            .filter(Boolean)
            .join("\n"),
        ),
        hint(
          "Check the site, account and surrounding details. Changes may save immediately. Parameterized links keep their query and fragment in Chrome. Inspect the link on the source page before opening.",
        ),
        row(
          button("Show tab", () => open(p)),
          button(
            "Approve " + a.kind,
            () => control("apply", j.updated),
            "primary",
          ),
        ),
      );
    }
    if (
      ["observe", "handoff", "blocked"].includes(j.status) &&
      j.turns < j.limit &&
      j.expires > Date.now()
    ) {
      nodes.push(
        button("Review updated page", async () => {
          const t = await chrome.tabs.get(p.id);
          if (!t.url || !/^https?:/.test(t.url))
            throw Error(
              "Open the target tab and grant access using the teacup.",
            );
          const fresh = await snapshot(t, p.viewport);
          const edit = field("Fresh evidence", fresh.text, "area");
          if (
            !j.actions ||
            !j.scope?.targets.some(
              (x) =>
                x.id === fresh.id &&
                x.origin === new URL(fresh.location).origin,
            )
          )
            fresh.controls = [];
          show(
            "Review updated page",
            el("strong", fresh.url),
            hint(
              p.url !== fresh.url
                ? "New destination. Verify the site and account."
                : "Verify the outcome. If uncertain, stop and inspect the page.",
            ),
            hint(
              "Updates can be sent as changed lines. Prior messages remain with T3.",
            ),
            edit,
            el("pre", JSON.stringify(fresh.controls, null, 2)),
            row(
              button("Back", () => detail(j)),
              button(
                "Share and continue",
                () => {
                  fresh.text = edit.value.slice(0, 30000);
                  return control("refresh", {
                    revision: j.updated,
                    page: fresh,
                  });
                },
                "primary",
              ),
            ),
          );
        }),
      );
    }
    const terminal = ["done", "stopped", "expired"].includes(j.status);
    const links = j.pages.map((page, i) => {
      const d = el("details");
      d.append(
        el("summary", "[" + (i + 1) + "] " + page.title),
        hint(
          (j.owned.includes(page.id) ? "Opened by Tea" : "Your tab") +
            " · " +
            page.url,
        ),
        el("pre", page.text),
        button("Show original tab", () => open(page)),
      );
      if (j.owned.includes(page.id) && terminal) {
        const close = button("Review closing this tab", async () => {
          const check = async () => {
            const t = await chrome.tabs.get(page.id);
            if (
              t.active ||
              t.pinned ||
              t.audible ||
              t.discarded ||
              t.pendingUrl ||
              t.windowId !== j.windowId ||
              t.url !== page.location ||
              t.groupId !== (j.group ?? -1)
            )
              throw Error(
                "Tab is active, moved, changed or protected. Check it in Chrome.",
              );
            await allow(t.url, true);
            return t;
          };
          const t = await check();
          if (!confirm("Close " + t.title + "? Unsaved changes may be lost."))
            return;
          await check();
          await chrome.tabs.remove(page.id);
          close.replaceWith(hint("Closed the task tab."));
        });
        d.append(close);
      }
      const quote = field("Find exact quote");
      d.append(
        quote,
        button("Locate quote", async () => {
          if (!quote.value.trim() || !page.text.includes(quote.value))
            throw Error("No exact quote in this snapshot.");
          await inject(
            { id: page.id, url: page.location },
            "quote",
            { quote: quote.value },
            page.doc,
          );
          await open(page);
        }),
      );
      return d;
    });
    const log = el("details");
    log.append(
      el("summary", "Activity"),
      el(
        "pre",
        j.log
          .map((r) => new Date(r.time).toLocaleTimeString() + " · " + r.note)
          .join("\n"),
      ),
    );

    show(
      "Task progress",
      el("strong", j.goal),
      hint(
        j.status +
          " · " +
          j.turns +
          "/" +
          j.limit +
          " model turns · " +
          j.model.model,
      ),
      ...(!terminal
        ? [
            hint(
              "Expires " +
                new Date(j.expires).toLocaleTimeString() +
                " · " +
                (j.scope?.kinds.join(", ") || "Read only"),
            ),
          ]
        : []),
      el("div", j.log.at(-1)?.note, "task-note"),
      ...nodes,
      ...(j.answer
        ? [el("pre", j.answer.replace(/\n?TEA_STEP [^\n]*$/, ""))]
        : []),
      row(
        button("All tasks", home),
        ...(!terminal
          ? [
              button(j.status === "paused" ? "Resume" : "Pause", () =>
                control(j.status === "paused" ? "resume" : "pause"),
              ),
              button("Take over", async () => {
                await control("stop");
                await open(p);
              }),
              button("Stop task", () => control("stop")),
            ]
          : [
              button("Run again", () =>
                plan(j.goal, {
                  ids: j.pages
                    .filter((x) => !j.owned.includes(x.id))
                    .map((x) => x.id),
                  limit: j.limit,
                }),
              ),
              button("Remove record", () => control("remove")),
            ]),
        ...(j.thread
          ? [
              Object.assign(el("a", "Open in T3 ↗"), {
                href:
                  "https://app.t3.codes/threads/" +
                  encodeURIComponent(bridge.session().environment) +
                  "/" +
                  encodeURIComponent(j.thread),
                target: "_blank",
                rel: "noopener noreferrer",
              }),
              button("Open conversation", async () => {
                dialog.close();
                await bridge.open(j.project, j.thread);
              }),
            ]
          : []),
      ),
      ...links,
      log,
      button("Export activity", () => {
        const a = el("a");
        a.download = "tea-activity-" + j.id + ".json";
        a.href = URL.createObjectURL(
          new Blob(
            [
              JSON.stringify(
                {
                  goal: j.goal,
                  model: j.model.model,
                  status: j.status,
                  turns: j.turns,
                  events: j.log,
                  expires: j.expires,
                  scope: j.scope,
                  sources: j.pages.map((p) => p.url),
                },
                null,
                2,
              ),
            ],
            { type: "application/json" },
          ),
        );
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      }),
    );
  }
  bridge.plan = plan;
  bridge.detail = detail;
  bridge.tools = extra;
  bridge.openTasks = home;
  update().catch(() => {});
  return {
    plan,
    home,
    extra,
    skills: extra.skills,
    useSkill: extra.use,
    savedSkills: extra.saved,
  };
}
