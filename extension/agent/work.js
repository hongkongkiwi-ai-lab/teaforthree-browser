import { snapshot, delta, inject } from "./engine.js";
import { allow } from "../rules.js";
import { csv } from "../studio/workflows.js";
export function parseRows(text) {
  const delimiter = text.split(/\r?\n/)[0].includes("\t") ? "\t" : ",";
  const rows = [];
  let r = [],
    cell = "",
    quoted = false;
  if (text.length > 100000)
    throw Error("Limit the input to 100,000 characters.");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === delimiter || c === "\n")) {
      r.push(cell.replace(/\r$/, ""));
      cell = "";
      if (c === "\n") {
        rows.push(r);
        r = [];
      }
    } else cell += c;
  }
  if (quoted) throw Error("Unclosed quote.");
  if (cell || r.length) {
    r.push(cell);
    rows.push(r);
  }
  if (
    !rows.length ||
    rows.length > 101 ||
    rows[0].length > 30 ||
    rows.some((row) => row.length !== rows[0].length)
  )
    throw Error("Use a rectangular CSV or TSV up to 101 rows and 30 columns.");
  return rows;
}
export function calendarFile(title, start, end, details) {
  if (
    !title.trim() ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start >= end
  )
    throw Error("Enter a title and valid start and end times.");
  const date = (t) =>
    new Date(t).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const escape = (s) =>
    s
      .replace(/\\/g, "\\\\")
      .replace(/[,;]/g, "\\$&")
      .replace(/\r\n?|\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Tea for Three//Agenda//EN",
    "BEGIN:VEVENT",
    "UID:" + crypto.randomUUID() + "@tea.local",
    "DTSTAMP:" + date(Date.now()),
    "DTSTART:" + date(start),
    "DTEND:" + date(end),
    "SUMMARY:" + escape(title),
    "DESCRIPTION:" + escape(details),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
export function mapRecord(headers, row, fields) {
  const normalize = (s) =>
    s
      .toLowerCase()
      .trim()
      .replace(/[ _-]+/g, " ");
  const updates = [];
  for (const [i, key] of headers.entries()) {
    if (!row[i]?.trim()) continue;
    const matching = fields
      .map((f, k) => [f, k])
      .filter(([f]) => normalize(f.name) === normalize(key));
    if (
      matching.length !== 1 ||
      ![
        "text",
        "search",
        "email",
        "url",
        "number",
        "date",
        "textarea",
      ].includes(matching[0][0].type)
    )
      continue;
    updates.push([matching[0][1], row[i]]);
  }
  return updates;
}
export function reconcile(first, second) {
  const table = (text) => {
    const [header, ...rows] = parseRows(text);
    if (
      header.length < 2 ||
      !rows.length ||
      rows.some((r) => !r[0].trim()) ||
      header.some((h) => !h.trim()) ||
      new Set(header).size !== header.length
    )
      throw Error(
        "Use a header, a nonempty ID in the first column and at least one value column.",
      );
    const byId = new Map();
    for (const row of rows) {
      const key = row[0].trim();
      byId.set(key, byId.has(key) ? null : row);
    }
    return { header, byId };
  };
  const a = table(first),
    b = table(second);
  if (JSON.stringify(a.header) !== JSON.stringify(b.header))
    throw Error("Use the same headers in the same order.");
  const out = [["ID", "Status", "Field", "Original", "Incoming"]];
  for (const id of new Set([...a.byId.keys(), ...b.byId.keys()])) {
    const x = a.byId.get(id),
      y = b.byId.get(id);
    if (!x || !y) {
      out.push([
        id,
        x === null || y === null
          ? "Duplicate ID"
          : !x
            ? "Incoming only"
            : "Original only",
        "",
        "",
        "",
      ]);
      continue;
    }
    const changes = a.header
      .slice(1)
      .flatMap((name, i) =>
        x[i + 1] === y[i + 1]
          ? []
          : [[id, "Changed", name, x[i + 1], y[i + 1]]],
      );
    out.push(...(changes.length ? changes : [[id, "Matched", "", "", ""]]));
  }
  return out;
}
export function businessTools(ui) {
  const {
    show,
    button,
    field,
    label,
    el,
    hint,
    row,
    report,
    active,
    bridge,
    dialog,
  } = ui;
  const save = (name, data) => {
    const a = el("a");
    a.download = name;
    a.href = URL.createObjectURL(
      new Blob([data], { type: "text/plain;charset=utf-8" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
  const context = async () => {
    const t = await active();
    if (!t?.url || !/^https?:/.test(t.url))
      throw Error("Grant access with the teacup first.");
    await allow(t.url);
    return t;
  };
  async function records() {
    const data = field("CSV with header row", "", "area");
    show(
      "Work with records",
      hint(
        "Paste customer, expense, ticket or inventory records. First column must be a unique ID visible on the target page. Column names match field labels. No form submission.",
      ),
      data,
      button("Review rows", () => {
        const [headers, ...rows] = parseRows(data.value);
        if (
          !rows.length ||
          headers.some((x) => !x.trim()) ||
          new Set(headers.map((x) => x.toLowerCase().replace(/[ _-]+/g, " ")))
            .size !== headers.length
        )
          throw Error(
            "Include one unique header per column and at least one record.",
          );
        const statuses = rows.map((r) =>
          !r[0]?.trim() ||
          rows.filter((other) => other[0].trim() === r[0].trim()).length > 1
            ? "Duplicate or missing ID"
            : "Ready",
        );
        const draw = () =>
          show(
            "Record queue",
            hint(
              "Open the matching record before applying each row. Verify any changes on the site.",
            ),
            ...rows.map((r, i) =>
              button(i + 1 + " · " + r[0] + " · " + statuses[i], async () => {
                if (statuses[i] !== "Ready")
                  throw Error("Check this item manually. No repeat write.");
                const t = await context(),
                  page = await snapshot(t);
                if (
                  !page.text
                    .split("\n")
                    .some((line) => line.trim() === r[0].trim())
                )
                  throw Error("No exact record ID on this page.");
                const { documentTool } = await import("../studio/document.js");
                const call = async (op, args) => {
                  await allow(t.url, true);
                  const current = await active();
                  if (current.id !== t.id || current.url !== t.url)
                    throw Error("The page changed.");
                  const [res] = await chrome.scripting.executeScript({
                    target: { tabId: t.id, documentIds: [page.doc] },
                    func: documentTool,
                    args: [op, args, t.url],
                  });
                  if (!res?.result || res.result.error)
                    throw Error(res?.result?.error || "The page changed.");
                  return res.result;
                };
                const form = await call("forms", {});
                const changes = mapRecord(
                  headers.slice(1),
                  r.slice(1),
                  form.fields,
                );
                if (!changes.length)
                  throw Error("No unique matching field labels.");
                show(
                  "Confirm record",
                  el("strong", page.title + " · " + page.url),
                  hint(
                    "Record " +
                      r[0] +
                      " · " +
                      changes.length +
                      " of " +
                      (headers.length - 1) +
                      " columns matched. Existing fields may be replaced or autosaved.",
                  ),
                  el(
                    "pre",
                    changes
                      .map(([k, v]) => form.fields[k].name + " → " + v)
                      .join("\n"),
                  ),
                  button("Apply matched fields", async () => {
                    if (statuses[i] !== "Ready") return;
                    statuses[i] = "Unconfirmed";
                    try {
                      const results = await call("fill", {
                        key: form.key,
                        changes,
                      });
                      statuses[i] =
                        results.length +
                        "/" +
                        changes.length +
                        " processed · " +
                        results.join(", ");
                    } finally {
                      draw();
                    }
                  }),
                  button("Return to queue", draw),
                );
              }),
            ),
            button("Download status CSV", () =>
              save(
                "record-status.csv",
                csv([
                  ["ID", "Status"],
                  ...rows.map((r, i) => [r[0], statuses[i]]),
                ]),
              ),
            ),
          );
        draw();
      }),
    );
  }
  async function grid() {
    const input = field("Tab-separated values", "", "area");
    show(
      "Spreadsheet range",
      hint(
        "Paste or copy values from a tabular selection. Edit locally. Tea only writes to empty, plain HTML grid cells. Leave canvas editors and existing formulas untouched.",
      ),
      input,
      button("Preview range", async () => {
        const rows = parseRows(input.value);
        const t = await context();
        await allow(t.url, true);
        const key = crypto.randomUUID();
        const run = async (op, doc) => {
          await allow(t.url, true);
          if ((await active()).id !== t.id)
            throw Error("Return to the original tab.");
          const [result] = await chrome.scripting.executeScript({
            target: { tabId: t.id, ...(doc ? { documentIds: [doc] } : {}) },
            args: [op, key, t.url, rows],
            func: (op, key, url, rows) => {
              if (location.href !== url) return null;
              const anchors = [
                ...document.querySelectorAll(
                  "[role=gridcell][aria-selected=true]",
                ),
              ];
              if (anchors.length !== 1) return null;
              const anchor = anchors[0],
                grid = anchor.closest("[role=grid]");
              if (!grid) return null;
              const lines = [...grid.querySelectorAll("[role=row]")];
              const start = lines.indexOf(anchor.closest("[role=row]"));
              if (start < 0) return null;
              const col = [
                ...lines[start].querySelectorAll("[role=gridcell]"),
              ].indexOf(anchor);
              if (col < 0) return null;
              const cells = rows.flatMap((row, i) =>
                row.map(
                  (v, j) =>
                    lines[i + start]?.querySelectorAll("[role=gridcell]")[
                      col + j
                    ],
                ),
              );
              const empty = (c) =>
                c?.isConnected &&
                c.isContentEditable &&
                !c.childElementCount &&
                !c.textContent &&
                !c.hasAttribute("data-formula") &&
                c.getClientRects().length;
              if (!cells.every(empty)) return null;
              if (op === "preview") {
                globalThis.__teaRange = { cells, key };
                return { row: start + 1, col: col + 1 };
              }
              const last = globalThis.__teaRange;
              delete globalThis.__teaRange;
              if (
                last?.key !== key ||
                cells.some((c, i) => c !== last.cells[i])
              )
                return null;
              const values = rows.flat();
              let count = 0;
              for (const [i, c] of cells.entries()) {
                if (!empty(c) || location.href !== url) break;
                c.textContent = values[i];
                c.dispatchEvent(new Event("input", { bubbles: true }));
                if (!c.isConnected || c.textContent !== values[i]) break;
                count++;
              }
              return { count };
            },
          });
          if (!result?.result)
            throw Error(
              "Select one starting cell in an empty, editable HTML grid. Existing values are protected.",
            );
          return result;
        };
        if (rows.flat().some((v) => /^\s*[=+@-]/.test(v)))
          throw Error("Use plain values without formula prefixes.");
        const preview = await run("preview");
        show(
          "Check range",
          el("strong", t.title + " · " + new URL(t.url).hostname),
          hint(
            "Start at row " +
              preview.result.row +
              ", column " +
              preview.result.col +
              " · " +
              rows.length +
              " × " +
              rows[0].length +
              " · cells can autosave.",
          ),
          el("pre", csv(rows)),
          button("Write empty cells", async () => {
            const r = await run("apply", preview.documentId);
            show(
              "Range result",
              hint(
                r.result.count +
                  "/" +
                  rows.flat().length +
                  " cells verified locally. Check the site before retrying.",
              ),
            );
          }),
        );
      }),
    );
  }
  function calendar() {
    const title = field("Meeting title"),
      start = field("Starts", "", "datetime-local"),
      end = field("Ends", "", "datetime-local"),
      body = field("Agenda", "", "area");
    show(
      "Draft a meeting",
      hint(
        "Local time · " +
          Intl.DateTimeFormat().resolvedOptions().timeZone +
          ". Download a calendar draft. No invitations are sent.",
      ),
      title,
      label("Start", start),
      label("End", end),
      body,
      button("Save calendar draft", () =>
        save(
          "meeting.ics",
          calendarFile(
            title.value,
            Date.parse(start.value),
            Date.parse(end.value),
            body.value,
          ),
        ),
      ),
    );
  }
  async function structure() {
    const t = await context(),
      p = await snapshot(t);
    show(
      "Page structure",
      hint(
        p.title +
          " · " +
          p.controls.length +
          " labeled controls · " +
          p.frames +
          " frames omitted",
      ),
      el(
        "pre",
        p.controls
          .map((c) => [c.id, c.role, c.label, c.to].filter(Boolean).join(" · "))
          .join("\n"),
      ),
      button("Download structure", () =>
        save("structure.json", JSON.stringify(p.controls, null, 2)),
      ),
    );
  }
  let timer;
  async function live() {
    const t = await context(),
      p = await snapshot(t);
    let latest = p,
      until = Date.now() + 300000,
      busy = false;
    const info = el("pre", p.text.slice(0, 1200)),
      stop = () => {
        clearInterval(timer);
        timer = null;
      };
    stop();
    show(
      "Live context",
      hint(
        "Updates locally every five seconds for five minutes while open. Only this document. No automatic sharing.",
      ),
      info,
      button("Attach latest excerpt", () => {
        bridge.add({
          ...latest,
          tabId: t.id,
          documentId: latest.doc,
          controls: [],
          text: latest.text.slice(0, 16000),
          selection: false,
          truncated: latest.partial || latest.text.length > 16000,
        });
        dialog.close();
      }),
      button("Stop updates", () => {
        stop();
        report("Updates stopped.");
      }),
    );
    dialog.addEventListener("close", stop, { once: true });
    timer = setInterval(async () => {
      if (busy) return;
      if (!info.isConnected || !dialog.open || Date.now() >= until) {
        stop();
        return;
      }
      busy = true;
      try {
        if ((await active()).id !== t.id)
          throw Error("Active tab changed. Stopped.");
        const next = await snapshot(t);
        if (next.doc !== p.doc) throw Error("Document changed. Stopped.");
        const d = delta(p.text, next.text);
        latest = next;
        info.textContent =
          "Added " +
          d.added.length +
          " · removed " +
          d.removed.length +
          "\n" +
          d.added.slice(0, 20).join("\n");
      } catch (e) {
        stop();
        report(e);
      } finally {
        busy = false;
      }
    }, 5000);
  }
  function compare() {
    const first = field("Original CSV or TSV", "", "area"),
      second = field("Incoming CSV or TSV", "", "area");
    show(
      "Reconcile records",
      hint(
        "Match exact IDs in column one. Use identical headers for receipts, transactions, file lists or stock counts. Values are compared as written, locally.",
      ),
      first,
      second,
      button("Compare records", () => {
        const result = reconcile(first.value, second.value),
          data = csv(result);
        show(
          "Reconciliation",
          hint("No changes made. Duplicates need manual review."),
          el("pre", data),
          button("Download differences", () =>
            save(
              "tea-differences.csv",
              csv(result.filter((r) => r[1] !== "Matched")),
            ),
          ),
          button("Download full report", () =>
            save("tea-reconciliation.csv", data),
          ),
        );
      }),
    );
  }
  async function region() {
    const t = await context();
    const owner = ui.account();
    const key = crypto.randomUUID();
    const { doc } = await inject(t, "identity");
    const cancel = () =>
      chrome.scripting
        .executeScript({
          target: { tabId: t.id, documentIds: [doc] },
          args: [key],
          func: (key) =>
            globalThis.__teaBox?.key === key && globalThis.__teaBox.stop(),
        })
        .catch(() => {});
    const notice = hint(
      "Drag around visible text on the page. Press Escape to cancel. Only the centers of visible text fragments inside the box are included.",
    );
    show(
      "Select page elements",
      notice,
      button("Cancel selection", async () => {
        await cancel();
        dialog.close();
      }),
    );
    dialog.addEventListener("close", cancel, { once: true });
    let picked;
    try {
      const [result] = await chrome.scripting.executeScript({
        target: { tabId: t.id, documentIds: [doc] },
        args: [key, t.url],
        func: (key, url) =>
          new Promise((resolve) => {
            if (location.href !== url) return resolve(null);
            globalThis.__teaBox?.stop();
            const host = document.createElement("div"),
              box = document.createElement("div");
            host.setAttribute("data-tea-region", "");
            host.style.cssText =
              "all:initial;position:fixed;inset:0;z-index:2147483647;cursor:crosshair;touch-action:none;background:rgba(0,50,30,.04)";
            box.style.cssText =
              "position:absolute;background:rgba(0,145,96,.15);outline:2px solid #028459;pointer-events:none";
            host.attachShadow({ mode: "closed" }).append(box);
            document.documentElement.append(host);
            const ctrl = new AbortController(),
              opts = { capture: true, signal: ctrl.signal };
            let start;
            const timer = setTimeout(() => stop(), 45000);
            const stop = (result = null) => {
              clearTimeout(timer);
              ctrl.abort();
              host.remove();
              delete globalThis.__teaBox;
              resolve(result);
            };
            globalThis.__teaBox = { key, stop };
            window.addEventListener(
              "keydown",
              (e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopImmediatePropagation();
                  stop();
                }
              },
              opts,
            );
            host.onpointerdown = (e) => {
              e.preventDefault();
              if (e.button !== 0) return;
              host.setPointerCapture(e.pointerId);
              start = [e.clientX, e.clientY];
            };
            host.onpointermove = (e) => {
              if (!start) return;
              box.style.left = Math.min(start[0], e.clientX) + "px";
              box.style.top = Math.min(start[1], e.clientY) + "px";
              box.style.width = Math.abs(start[0] - e.clientX) + "px";
              box.style.height = Math.abs(start[1] - e.clientY) + "px";
            };
            host.onpointercancel = () => stop();
            host.onpointerup = (e) => {
              if (!start || location.href !== url) return stop();
              host.onpointermove(e);
              const area = box.getBoundingClientRect();
              host.style.pointerEvents = "none";
              const tree = document.createTreeWalker(
                document.body,
                NodeFilter.SHOW_TEXT,
              );
              const lines = [];
              let size = 0,
                visited = 0;
              for (let n; (n = tree.nextNode());) {
                if (++visited > 35000 || size > 15500) break;
                const p = n.parentElement;
                if (
                  !p ||
                  !n.data.trim() ||
                  p.closest(
                    "script,style,noscript,textarea,select,input,[contenteditable],[role=textbox],[hidden],[aria-hidden=true],[inert]",
                  ) ||
                  !p.checkVisibility({
                    checkOpacity: true,
                    checkVisibilityCSS: true,
                  })
                )
                  continue;
                const r = document.createRange();
                r.selectNodeContents(n);
                const rects = [...r.getClientRects()];
                if (
                  !rects.length ||
                  !rects.every((r) => {
                    const x = r.left + r.width / 2,
                      y = r.top + r.height / 2;
                    return (
                      r.width &&
                      r.height &&
                      x >= area.left &&
                      x <= area.right &&
                      y >= area.top &&
                      y <= area.bottom &&
                      document.elementFromPoint(x, y) === p
                    );
                  })
                )
                  continue;
                const text = n.data.trim().slice(0, 16000 - size);
                lines.push(text);
                size += text.length + 1;
              }
              host.style.pointerEvents = "auto";
              host.onclick = (e) => {
                e.preventDefault();
                e.stopImmediatePropagation();
              };
              setTimeout(() => {
                if (globalThis.__teaBox?.key === key)
                  stop({
                    lines,
                    title: document.title.slice(0, 150),
                    url: location.origin + location.pathname,
                  });
              }, 120);
            };
          }),
      });
      picked = result?.result;
    } finally {
      dialog.removeEventListener("close", cancel);
    }
    if (!dialog.open || !notice.isConnected || owner !== ui.account()) return;
    if (!picked?.lines?.length)
      throw Error("No complete text elements selected. Try a larger region.");
    const text = field("Selected elements", picked.lines.join("\n"), "area");
    show(
      "Review selected elements",
      hint(picked.lines.length + " text fragments · " + picked.url),
      text,
      button("Attach region", async () => {
        if (ui.account() !== owner || !text.value.trim())
          throw Error("Check selection and connection.");
        await inject(t, "identity", {}, doc);
        bridge.add({
          title: picked.title,
          url: picked.url,
          tabId: t.id,
          documentId: doc,
          text: text.value.slice(0, 16000),
          selection: true,
          truncated: text.value.length > 16000,
          controls: [],
          time: Date.now(),
        });
        dialog.close();
      }),
      button("Select again", region),
    );
  }
  return { records, grid, calendar, structure, live, compare, region };
}
