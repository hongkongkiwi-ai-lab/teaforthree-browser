import { csv } from "./studio/workflows.js";
import { comparison, parseTable, sourceUrl } from "./widgets.js";

const views = {
  kanban: ["Kanban", "Card | Lane | Owner | Due"],
  matrix: ["Decision matrix", "Option | Impact | Ease | Confidence"],
  sheet: ["Spreadsheet", "Item | Quantity | Unit price"],
  chart: ["Chart", "Label | Value"],
  document: ["Document editor", "Section | Text"],
  notebook: ["Research notebook", "Topic | Evidence | Source"],
  diff: ["Compare revisions", "Section | Before | After"],
  files: ["File gallery", "File | Description | URL"],
  workflow: ["Workflow tracker", "Step | Status | Owner | Due"],

  shopping: ["Shopping", "Product | Price | Shop | Source"],
  travel: ["Trip planner", "Place | Day | Cost | Notes"],
  calendar: ["Calendar", "Event | Start UTC | End UTC | Location"],
  email: ["Email drafts", "To | Subject | Body"],
  research: ["Research", "Claim | Evidence | Source"],
  form: ["Questionnaire", "Field | Type | Options"],
  media: ["Media", "Title | Media | URL"],
  analysis: ["Data analysis", "Category | Value | Group"],
  tasks: ["Task dashboard", "Task | Status | Owner | Due"],
  custom: ["Custom cards", "Item | Detail | Source"],
};
export function registerViews(menu) {
  menu.add(new Option("Dashboard", "dashboard"));
  for (const [key, [label]] of Object.entries(views))
    menu.add(new Option(label, key));
}
function plainLink(url, title) {
  const a = el("a", title);
  a.href = url.href;
  a.rel = "noopener noreferrer";
  a.target = "_blank";
  return a;
}
function saveFile(name, body, type) {
  const a = el("a");
  a.download = name;
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function inputFor(label, value = "", multi = false) {
  const n = el(multi ? "textarea" : "input");
  n.value = value;
  n.setAttribute("aria-label", label);
  n.placeholder = label;
  return n;
}
export function utcDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?Z$/.test(value))
    return NaN;
  const n = Date.parse(value);
  return Number.isFinite(n) &&
    new Date(n).toISOString().slice(0, 16) === value.slice(0, 16)
    ? n
    : NaN;
}
function advanced(kind, table, state, draft, card) {
  const { rows, headers } = table;
  const field = (i, j, label, value, multi = false) =>
    state.bind(inputFor(label, value, multi), i + "." + j);
  const update = (label, fn) => button(label, () => draft(fn()));
  if (kind === "kanban") {
    const lanes = ["To do", "In progress", "Blocked", "Done"];
    const values = { ...state.data.statuses },
      grid = el("div", null, "tea-lanes");
    const status = (i) => values[i] ?? rows[i][1];
    const render = (focus) => {
      grid.replaceChildren();
      for (const lane of new Set([
        ...lanes,
        ...rows.map((_, i) => status(i)),
      ])) {
        const column = el("section"),
          items = rows.map((_, i) => i).filter((i) => status(i) === lane);
        column.append(el("strong", lane + " · " + items.length));
        for (const i of items) {
          const [name, , owner, due] = rows[i],
            node = el("article"),
            select = el("select");
          select.setAttribute("aria-label", "Move " + name);
          for (const label of new Set([rows[i][1], ...lanes]))
            select.add(new Option(label, label));
          select.value = lane;
          select.onchange = () => {
            values[i] = select.value;
            state.save({ statuses: values });
            render(i);
          };
          node.append(el("b", name), el("small", owner + " · " + due), select);
          column.append(node);
          if (i === focus) queueMicrotask(() => select.focus());
        }
        grid.append(column);
      }
    };
    render();
    card.append(
      grid,
      update("Draft board update", () =>
        rows
          .map(([a, , b, c], i) => [a, status(i), b, c].join(" · "))
          .join("\n"),
      ),
    );
    return true;
  }
  if (kind === "sheet" || kind === "matrix") {
    const sheet = el("div", null, "tea-sheet"),
      grid = el("table"),
      head = el("tr"),
      summary = el("output");
    const matrix = kind === "matrix";
    const columns = matrix
      ? ["Option", "Impact", "Ease", "Confidence"]
      : headers;
    for (const name of [...columns, matrix ? "Score" : "Total"])
      head.append(el("th", name));
    grid.append(head);
    const weights = matrix
      ? columns.slice(1).map((name, j) => {
          const n = field("weight", j, name + " weight", "1");
          n.type = "number";
          n.min = 0;
          n.step = "any";
          const label = el("label", name + " weight ");
          label.append(n);
          card.append(label);
          return n;
        })
      : [];
    const body = rows.map((r, i) => {
      const tr = el("tr"),
        result = el("td"),
        cells = r.map((v, j) => {
          const cell = el("td"),
            n = field(i, j, columns[j] + " " + (i + 1), v);
          if (j) {
            n.inputMode = "decimal";
          }
          cell.append(n);
          tr.append(cell);
          return n;
        });
      tr.append(result);
      grid.append(tr);
      return { cells, result };
    });
    function calc() {
      const w = weights.map((n) => (n.value === "" ? NaN : Number(n.value))),
        sum = w.reduce((a, b) => a + b, 0);
      let total = 0,
        valid = true,
        best = -Infinity,
        leader = "";
      for (const { cells, result } of body) {
        const nums = cells
          .slice(1)
          .map((n) => (n.value.trim() ? Number(n.value) : NaN));
        const x = matrix
          ? nums.reduce((a, b, i) => a + b * w[i], 0) / sum
          : nums[0] * nums[1];
        const ok = Number.isFinite(x) && w.every((n) => n >= 0);
        result.textContent = ok ? String(Number(x.toFixed(3))) : "—";
        if (!ok) valid = false;
        else {
          total += x;
          if (x > best) {
            leader = cells[0].value;
            best = x;
          }
        }
      }
      summary.textContent = !valid
        ? "Check numbers and weights."
        : matrix
          ? "Highest score · " + leader
          : "Total · " + Number(total.toFixed(3));
    }
    card.addEventListener("input", calc);
    calc();
    const data = () => [
      [...columns, matrix ? "Score" : "Total"],
      ...body.map(({ cells, result }) => [
        ...cells.map((n) => n.value),
        result.textContent,
      ]),
    ];
    sheet.append(grid);
    card.append(
      summary,
      sheet,
      button("Export spreadsheet", () =>
        saveFile("table.csv", csv(data()), "text/csv"),
      ),
      update("Review table", () => csv(data())),
    );
    return true;
  }
  if (kind === "chart") {
    const chart = el("div"),
      mode = el("select");
    mode.setAttribute("aria-label", "Chart type");
    for (const name of ["Bars", "Line", "Share"])
      mode.add(new Option(name, name));
    const values = table.metrics[1];
    if (!values) {
      card.append(
        el("p", "Use nonnegative numbers with matching units."),
        el("pre", table.raw),
      );
      return true;
    }
    const max = Math.max(...values) || 1,
      total = values.reduce((x, y) => x + y, 0);
    const draw = () => {
      chart.replaceChildren();
      if (mode.value === "Line") {
        const svg = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg",
          ),
          line = document.createElementNS(svg.namespaceURI, "polyline");
        svg.setAttribute("viewBox", "0 0 300 110");
        svg.setAttribute("aria-hidden", "true");
        line.setAttribute(
          "points",
          values
            .map(
              (v, i) =>
                4 +
                (i * 292) / (rows.length - 1) +
                "," +
                (105 - (v / max) * 100),
            )
            .join(" "),
        );
        line.setAttribute("fill", "none");
        line.setAttribute("stroke", "var(--brand)");
        line.setAttribute("stroke-width", "3");
        svg.append(line);
        chart.append(svg);
      }
      rows.forEach(([label, value], i) => {
        const share = total ? values[i] / total : 0;
        const entry = el(
          "div",
          label +
            " · " +
            (mode.value === "Share" ? (share * 100).toFixed(1) + "%" : value),
        );
        if (mode.value !== "Line") {
          const bar = el("progress");
          bar.setAttribute("aria-label", label);
          bar.max = 1;
          bar.value = mode.value === "Share" ? share : values[i] / max;
          entry.append(bar);
        }
        chart.append(entry);
      });
    };
    mode.onchange = draw;
    draw();
    card.append(mode, chart);
    return true;
  }
  if (kind === "document" || kind === "notebook" || kind === "diff") {
    const edits = [];
    for (const [i, [title, text, source]] of rows.entries()) {
      const article = el("article");
      article.append(el("strong", title));
      if (kind === "diff") {
        article.append(el("del", text), el("ins", source));
        const pick = el("select");
        pick.setAttribute("aria-label", "Choose " + title);
        pick.add(new Option("Keep original", "old"));
        pick.add(new Option("Accept change", "new"));
        state.bind(pick, "pick" + i);
        article.append(pick);
        edits.push(() => title + "\n" + (pick.value === "new" ? source : text));
      } else {
        if (kind === "notebook") {
          const url = sourceUrl(source);
          article.append(
            el("blockquote", text),
            url ? plainLink(url, url.hostname) : el("small", source),
          );
        }
        const note = field(i, 1, title, kind === "document" ? text : "", true);
        note.rows = 4;
        article.append(note);
        edits.push(
          () =>
            title +
            "\n" +
            (kind === "notebook" ? text + "\n" + source + "\n" : "") +
            note.value,
        );
      }
      card.append(article);
    }
    const content = () => edits.map((f) => f()).join("\n\n");
    card.append(
      update("Review edits", content),
      button("Download Markdown", () =>
        saveFile("notes.md", content(), "text/markdown"),
      ),
    );
    return true;
  }
  return false;
}

function special(table, state, draft, cite) {
  const { headers, rows, metrics } = table;
  let kind = Object.keys(views).find(
    (k) => views[k][1].toLowerCase() === headers.join(" | ").toLowerCase(),
  );
  if (!kind) return;
  const card = el("section", null, "tea-card data-view");
  card.append(el("strong", views[kind][0]));
  if (advanced(kind, table, state, draft, card)) return card;
  if (kind === "workflow") kind = "tasks";
  if (kind === "files") card.classList.add("tea-gallery");
  if (kind === "analysis" && metrics[1]) {
    const grouped = new Map();
    for (const [i, row] of rows.entries())
      grouped.set(row[2], (grouped.get(row[2]) || 0) + metrics[1][i]);
    const totals = el("details");
    totals.append(el("summary", "Totals by group"));
    for (const [name, value] of grouped)
      totals.append(el("div", name + " · " + Number(value.toPrecision(12))));
    card.append(totals, comparison(table, draft, state, cite));
    return card;
  }
  if (kind === "shopping") {
    const log = el("details"),
      records = state.data.prices ?? [];
    const render = () => {
      log.replaceChildren(
        el("summary", "Price history · " + records.length + " entries"),
      );
      for (const item of records)
        log.append(
          el(
            "div",
            new Date(item.date).toLocaleDateString() +
              " · " +
              rows[item.index][0] +
              " · " +
              item.price,
          ),
        );
    };
    const product = el("select"),
      price = inputFor("Observed price");
    product.setAttribute("aria-label", "Product to track");
    rows.forEach((r, i) => product.add(new Option(r[0], i)));
    product.onchange = () => (price.value = rows[Number(product.value)][1]);
    product.onchange();
    price.maxLength = 40;
    render();
    card.append(
      comparison(table, draft, state, cite),
      product,
      price,
      button("Record price", () => {
        if (!price.value.trim()) return;
        records.unshift({
          index: Number(product.value),
          price: price.value.trim(),
          date: Date.now(),
        });
        records.splice(50);
        state.save({ prices: records });
        render();
        log.open = true;
      }),
      log,
    );
    return card;
  }
  if (["analysis", "custom"].includes(kind))
    return comparison(table, draft, state, cite);
  const fields = [],
    statuses = { ...state.data.statuses };
  const progress = el("small");
  const sync = () => {
    progress.textContent =
      rows.filter((r, i) =>
        /^(done|complete|completed)$/i.test(statuses[i] ?? r[1]),
      ).length +
      " of " +
      rows.length +
      " done";
  };
  if (kind === "tasks") {
    sync();
    card.append(progress);
  }
  for (const [i, row] of rows.entries()) {
    const [a, b, c, d] = row;
    const line = el("article");
    card.append(line);
    if (kind === "form") {
      const options = c
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
      const n =
        b.toLowerCase() === "choice" && options.length
          ? el("select")
          : inputFor(a, "", b.toLowerCase() === "paragraph");
      if (n.tagName === "SELECT") {
        n.add(new Option("Select…", ""));
        for (const o of options) n.add(new Option(o, o));
      }
      n.setAttribute("aria-label", a);
      line.append(el("div", a), n);
      state.bind(n, i);
      fields.push([a, n]);
      continue;
    }
    if (kind === "email") {
      const to = inputFor("Recipient", a),
        subject = inputFor("Subject", b),
        body = inputFor("Message", c, true);
      [to, subject, body].forEach((field, j) => state.bind(field, i + "." + j));
      line.append(
        to,
        subject,
        body,
        button("Review in draft", () =>
          draft(
            "Review this email. Do not send.\nTo: " +
              to.value +
              "\nSubject: " +
              subject.value +
              "\n" +
              body.value,
          ),
        ),
        button("Save draft", () =>
          saveFile(
            "draft.eml",
            "X-Unsent: 1\r\nTo: " +
              to.value.replace(/[\r\n]/g, "") +
              "\r\nSubject: " +
              subject.value.replace(/[\r\n]/g, "") +
              "\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n" +
              body.value,
            "message/rfc822",
          ),
        ),
      );
      continue;
    }
    line.append(el("strong", a));
    if (kind === "tasks") {
      const picker = el("select");
      picker.setAttribute("aria-label", "Status for " + a);
      for (const o of new Set([b, "To do", "In progress", "Blocked", "Done"]))
        picker.add(new Option(o, o));
      picker.value = statuses[i] ?? b;
      picker.onchange = () => {
        statuses[i] = picker.value;
        state.save({ statuses });
        sync();
      };
      line.append(el("div", c + " · " + d), picker);
      continue;
    }
    if (kind === "travel") {
      const map = new URL("https://www.google.com/maps/search/");
      map.searchParams.set("api", "1");
      map.searchParams.set("query", a);
      line.append(
        el("div", b + " · " + c),
        el("p", d),
        plainLink(map, "Open in Maps ↗"),
      );
      continue;
    }
    if (kind === "calendar") {
      const start = utcDate(b),
        end = utcDate(c);
      line.append(el("div", b + " – " + c), el("div", d));
      if (
        /Z$/.test(b) &&
        /Z$/.test(c) &&
        Number.isFinite(start) &&
        end > start
      ) {
        const date = (ms) =>
          new Date(ms)
            .toISOString()
            .replace(/[-:]/g, "")
            .replace(".000", "")
            .replace(/\.\d+Z$/, "Z");
        const clean = (t) =>
          t.replace(/[\\,;]/g, "\\$&").replace(/[\r\n]/g, " ");
        line.append(
          button("Save calendar event", () =>
            saveFile(
              "event.ics",
              [
                "BEGIN:VCALENDAR",
                "VERSION:2.0",
                "PRODID:-//Tea//Calendar//EN",
                "BEGIN:VEVENT",
                "UID:" + crypto.randomUUID() + "@tea",
                "DTSTAMP:" + date(Date.now()),
                "DTSTART:" + date(start),
                "DTEND:" + date(end),
                "SUMMARY:" + clean(a),
                "LOCATION:" + clean(d),
                "END:VEVENT",
                "END:VCALENDAR",
                "",
              ].join("\r\n"),
              "text/calendar",
            ),
          ),
        );
      }
      line.append(
        button("Propose time", () =>
          draft(
            "Proposed time for " +
              a +
              ": " +
              b +
              " – " +
              c +
              ". Confirm before scheduling.",
          ),
        ),
      );
      continue;
    }
    const url = sourceUrl(c);
    if (kind === "media" && url && /^(image|video|audio)$/i.test(b)) {
      const tag = b.toLowerCase() === "image" ? "img" : b.toLowerCase();
      const load = button("Load " + b + " from " + url.hostname, () => {
        const media = el(tag);
        media.controls = true;
        media.alt = a;
        media.referrerPolicy = "no-referrer";
        media.src = url.href;
        load.replaceWith(media);
      });
      line.append(load, plainLink(url, "Open source ↗"));
    } else {
      const detail = el("div");
      inline(detail, b, cite);
      line.append(detail);
      if (url) line.append(plainLink(url, url.hostname + " ↗"));
      else inline(line, c, cite);
    }
  }
  if (kind === "form")
    card.append(
      el("small", "Leave credentials and sensitive data out."),
      button("Review answers", () =>
        draft(
          fields
            .filter(([, n]) => n.value)
            .map(([label, n]) => label + ": " + n.value)
            .join("\n"),
        ),
      ),
    );
  if (kind === "tasks")
    card.append(
      button("Draft task update", () =>
        draft(
          rows
            .map(
              (r, i) =>
                r[0] +
                " · " +
                (statuses[i] ?? r[1]) +
                " · " +
                r[2] +
                " · " +
                r[3],
            )
            .join("\n"),
        ),
      ),
    );
  const raw = el("details");
  raw.append(el("summary", "Original table"), el("pre", table.raw));
  card.append(raw);
  return card;
}

const formats = {
  ...Object.fromEntries(
    Object.entries(views).map(([key, [label, columns]]) => [
      key,
      "For " +
        label +
        " use a Markdown table with this exact header | " +
        columns +
        " | and outer pipes, a dashed separator row and 2–20 rows. Use only known information. Never invent URLs, contacts or facts. Do not send, schedule, submit or purchase anything. " +
        ({
          kanban: "Use To do, In progress, Blocked or Done for Lane.",
          sheet: "Use plain numbers and a consistent currency.",
          matrix:
            "Use numeric ratings on a consistent scale. Ask for missing ratings.",
          chart: "Use nonnegative numeric values with a single unit.",
          calendar: "Use ISO 8601 times ending in Z.",
          form: "Use text, paragraph or choice with comma-separated options. Do not request secrets.",
          media: "Use image, audio or video and a direct HTTPS URL.",
          analysis: "Use nonnegative numeric values in a common unit.",
        }[key] ?? ""),
    ]),
  ),
  dashboard:
    "Create a Markdown dashboard with separate headings, an overview checklist, a | Label | Value | chart and a | Card | Lane | Owner | Due | Kanban board. Use dashed separators, outer pipes, 2–20 rows, blank lines between tables and only verified facts.",
  plan: "Write a practical plan as Markdown checkboxes, one line per step starting with - [ ] or - [x]. Mark only verified completed steps.",
  cards:
    "Make a study deck using a Markdown table with exactly two columns, Question and Answer, with 2–20 rows. Include outer pipes and a dashed separator row.",
  timeline:
    "Use a chronological Markdown table with Time, Event and Details columns, 2–20 rows, outer pipes and a dashed separator row. Keep unknown dates explicit.",
  jobs: "Build a shortlist from the supplied listings. Use a Markdown table with outer pipes, a dashed separator and 2–20 rows if available. Start with Role and company, then location, pay, fit, missing details and Source. Cite evidence, preserve known listing IDs, never invent links or pay. End with useful next steps. Do not apply or contact anyone.",
};
const visual =
  " When available use html_preview and html_render to show a self-contained interactive version in T3 as well. Preserve the Markdown in the final reply for Tea. No network calls or automatic actions.";
export function requestFormat(mode, attached) {
  return formats[mode]
    ? "\n\n[Tea view]\n" + formats[mode] + (attached ? "" : visual)
    : "";
}
export function stripFormat(text) {
  for (const mode of Object.keys(formats))
    for (const attached of [true, false]) {
      const suffix = requestFormat(mode, attached);
      if (text.endsWith(suffix)) return text.slice(0, -suffix.length);
    }
  return text;
}
function el(tag, text, cls) {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
function button(text, action) {
  const n = el("button", text);
  n.type = "button";
  n.onclick = action;
  return n;
}
export function memory(key, store) {
  let data = {};
  try {
    data = JSON.parse(store?.getItem(key) || "{}");
  } catch {}
  return {
    data,
    save(patch) {
      Object.assign(data, patch);
      try {
        store?.setItem(key, JSON.stringify(data));
      } catch {
        /* Keep the live controls usable when storage is full. */
      }
    },
  };
}
// Small, non-executing math and flow grammars. Unrecognized syntax stays visible.
function formula(source) {
  const node = (tag, text) => {
    const n = document.createElementNS(
      "http://www.w3.org/1998/Math/MathML",
      tag,
    );
    if (text) n.textContent = text;
    return n;
  };
  const tokens = source.match(/\\[A-Za-z]+|\d+(?:\.\d+)?|[^\s]/gu) ?? [];
  if (tokens.length > 180) return;
  let pos = 0;
  function atom(depth) {
    if (depth > 12) throw Error();
    const token = tokens[pos++];
    if (!token || token === "}") throw Error();
    if (token === "{") {
      const group = sequence(depth + 1);
      if (tokens[pos++] !== "}") throw Error();
      return group;
    }
    if (token === "\\frac" || token === "\\sqrt") {
      const n = node(token === "\\frac" ? "mfrac" : "msqrt");
      n.append(atom(depth + 1));
      if (token === "\\frac") n.append(atom(depth + 1));
      return n;
    }
    const symbol = {
      "\\pi": "π",
      "\\times": "×",
      "\\cdot": "·",
      "\\le": "≤",
      "\\ge": "≥",
      "\\alpha": "α",
      "\\beta": "β",
      "\\theta": "θ",
      "\\sum": "∑",
    }[token];
    if (token.startsWith("\\") && !symbol) throw Error();
    return node(
      /^\d/.test(token) ? "mn" : /^[a-zA-Z]$/.test(token) ? "mi" : "mo",
      symbol ?? token,
    );
  }
  function sequence(depth) {
    const line = node("mrow");
    while (pos < tokens.length && tokens[pos] !== "}") {
      let n = atom(depth);
      while (tokens[pos] === "^" || tokens[pos] === "_") {
        const power = node(tokens[pos++] === "^" ? "msup" : "msub");
        power.append(n, atom(depth + 1));
        n = power;
      }
      line.append(n);
    }
    return line;
  }
  try {
    const result = node("math");
    result.append(sequence(0));
    if (pos === tokens.length) {
      result.setAttribute("aria-label", source);
      return result;
    }
  } catch {}
}
function flow(code) {
  const rows = code.trim().split("\n").filter(Boolean);
  if (/^(flowchart|graph) (TD|LR|TB)$/.test(rows[0])) rows.shift();
  if (!rows.length || rows.length > 40) return;
  const chart = el("div", null, "tea-flow");
  for (const line of rows) {
    const steps = line.split(/\s*-->\s*/);
    if (steps.length < 2 || steps.some((s) => !s.trim() || s.length > 120))
      return;
    const group = el("div");
    steps.forEach((s, i) => {
      if (i) group.append(el("span", " → "));
      group.append(el("b", s.trim().replace(/^\w+\[([^\]]+)\]$/, "$1")));
    });
    chart.append(group);
  }
  return chart;
}

export function extractQuote(before) {
  const m = String(before || "").match(
    /(?:"([^"\n]{6,240})"|“([^”\n]{6,240})”|`([^`\n]{6,240})`)\s*$/,
  );
  return (m?.[1] || m?.[2] || m?.[3] || "").trim();
}

function inline(parent, text, cite) {
  let cursor = 0;
  for (const part of text.split(
    /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]{1,180}\]\(https:\/\/[^\s)]+\)|\[\d{1,2}\]|~~[^~\n]+~~|\*[^*\n]+\*|\\\([^\n]{1,500}?\\\)|\$(?!\s)[^$\n]{1,500}(?<!\s)\$(?!\d))/g,
  )) {
    const start = cursor;
    cursor += part.length;
    const url = part.startsWith("[") && sourceUrl(part);
    if (url) {
      const link = el(
        "a",
        part.slice(1, part.indexOf("]")) + " ↗ " + url.hostname,
      );
      link.href = url.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      parent.append(link);
    } else if (
      /^\[\d+\]$/.test(part) &&
      cite?.[Number(part.slice(1, -1)) - 1]
    ) {
      const source = cite[Number(part.slice(1, -1)) - 1];
      const quote = extractQuote(text.slice(0, start));
      const b = button(part, () => {
        if (quote) source.dataset.quote = quote;
        else delete source.dataset.quote;
        source.click();
      });
      b.title = quote
        ? source.textContent + " — Locate: " + quote.slice(0, 60)
        : source.textContent;
      b.className = "inline-cite";
      parent.append(b);
    } else if (part.startsWith("**") && part.endsWith("**") && part.length > 4)
      parent.append(el("strong", part.slice(2, -2)));
    else if (part.startsWith("`") && part.endsWith("`") && part.length > 2)
      parent.append(el("code", part.slice(1, -1)));
    else if (part.startsWith("~~") && part.endsWith("~~"))
      parent.append(el("del", part.slice(2, -2)));
    else if (part.startsWith("*") && part.endsWith("*") && part.length > 2)
      parent.append(el("em", part.slice(1, -1)));
    else if (part.startsWith("\\(") && part.endsWith("\\)"))
      parent.append(formula(part.slice(2, -2)) ?? part);
    else if (part.startsWith("$") && part.endsWith("$") && part.length > 2)
      parent.append(formula(part.slice(1, -1)) ?? part);
    else parent.append(part);
  }
}
function checklist(lines, state, draft, cite) {
  const card = el("section", null, "tea-card"),
    count = el("strong"),
    bar = el("progress");
  const checked = lines.map((l, i) => state.data.checked?.[i] ?? l[1] !== " ");
  bar.max = lines.length;
  bar.setAttribute("aria-label", "Plan progress");
  function update() {
    bar.value = checked.filter(Boolean).length;
    count.textContent = bar.value + " of " + lines.length + " complete";
  }
  card.append(count, bar);
  lines.forEach((line, i) => {
    const label = el("label"),
      box = el("input"),
      span = el("span");
    box.type = "checkbox";
    box.checked = checked[i];
    box.onchange = () => {
      checked[i] = box.checked;
      state.save({ checked });
      update();
    };
    inline(span, line[2], cite);
    label.append(box, span);
    card.append(label);
  });
  update();
  card.append(
    button("Draft progress update", () =>
      draft(
        "My plan progress:\n" +
          lines
            .map((l, i) => "- [" + (checked[i] ? "x" : " ") + "] " + l[2])
            .join("\n") +
          "\nWhat should I do next?",
      ),
    ),
  );
  return card;
}
function study({ rows }, state, draft) {
  const card = el("section", null, "tea-card"),
    counter = el("small"),
    question = el("h3"),
    answer = el("p");
  let index = Math.min(state.data.index || 0, rows.length - 1);
  function move(delta) {
    index = (index + delta + rows.length) % rows.length;
    counter.textContent = "Card " + (index + 1) + " of " + rows.length;
    question.textContent = rows[index][0];
    answer.textContent = rows[index][1];
    answer.hidden = true;
    flip.textContent = "Show answer";
    if (delta) state.save({ index });
  }
  const flip = button("Show answer", () => {
    answer.hidden = !answer.hidden;
    flip.textContent = answer.hidden ? "Show answer" : "Hide answer";
  });
  card.append(
    counter,
    question,
    answer,
    button("Previous", () => move(-1)),
    flip,
    button("Next", () => move(1)),
    button("Ask about this", () =>
      draft("Explain this in more detail: " + rows[index][0]),
    ),
  );
  move(0);
  return card;
}
function timeline({ rows }, draft, cite) {
  const card = el("ol", null, "tea-card timeline");
  for (const [time, event, ...details] of rows) {
    const item = el("li"),
      body = el("details");
    body.append(el("summary", event));
    inline(body, details.join(" · "), cite);
    body.append(
      button("Plan this step", () =>
        draft("Help me plan " + event + " (" + time + ")."),
      ),
    );
    item.append(el("small", time), body);
    card.append(item);
  }
  return card;
}
export function richReply(text, key, draft, cite, store) {
  const root = el("div", null, "rich-reply");
  let serial = 0;
  const state = () => {
    const id = key + ":" + serial++;
    const entry = memory(id, store);
    const edits = memory("private:" + id, store?.privateStore);
    entry.bind = (control, field) => {
      if (Object.hasOwn(edits.data, field)) control.value = edits.data[field];
      control.addEventListener("input", () =>
        edits.save({ [field]: control.value }),
      );
      return control;
    };
    return entry;
  };
  function prose(text) {
    const lines = text.split(/\r?\n/);
    const task = /^\s*[-*] \[([ xX])\] (.+)$/;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const fence = line.match(/^\s*(`{3,}|~{3,})(.*)$/);
      if (fence) {
        const content = [];
        while (++i < lines.length && !lines[i].trimStart().startsWith(fence[1]))
          content.push(lines[i]);
        const code = content.join("\n"),
          pre = el("pre", code);
        const copy = button("Copy code", async () => {
          try {
            await navigator.clipboard.writeText(code);
            copy.textContent = "Copied";
          } catch {
            copy.textContent = "Select code to copy";
          }
        });
        const lang = fence[2].trim();
        const visual = /^(flow|mermaid)$/.test(lang)
          ? flow(code)
          : lang === "math"
            ? formula(code)
            : null;
        if (visual) {
          const details = el("details");
          details.append(el("summary", "View source"), copy, pre);
          root.append(visual, details);
        } else root.append(el("small", fence[2]), copy, pre);
        continue;
      }
      if (task.test(line)) {
        const items = [line.match(task)];
        while (task.test(lines[i + 1] || "") && items.length < 60)
          items.push(lines[++i].match(task));
        root.append(checklist(items, state(), draft, cite));
        continue;
      }
      const heading = line.match(/^#{1,6}\s+(.+)/);
      const n = el(
        heading ? "h3" : line.startsWith("> ") ? "blockquote" : "div",
      );
      inline(
        n,
        heading?.[1] ??
          (line.replace(/^> /, "").replace(/^[-*] /, "• ") || "\u00a0"),
        cite,
      );
      root.append(n);
    }
  }
  let rest = text;
  for (let i = 0; i < 8; i++) {
    const table = parseTable(rest);
    if (!table) break;
    if (table.before) prose(table.before);
    const headers = table.headers.join("|").toLowerCase();
    if (headers === "question|answer")
      root.append(study(table, state(), draft));
    else if (/^(time|date|day)\|(event|activity|milestone)\|/.test(headers))
      root.append(timeline(table, draft, cite));
    else {
      const local = state();
      root.append(
        special(table, local, draft, cite) ??
          comparison(table, draft, local, cite),
      );
    }
    rest = table.after;
  }
  if (rest) prose(rest);
  for (const widget of root.querySelectorAll(
    ":scope > .tea-card,:scope > .comparison",
  )) {
    const open = button("Expand view", () => {
      const modal = el("dialog", null, "tea-expanded"),
        marker = document.createComment("view");
      const close = button("Return to chat", () => modal.close());
      widget.before(marker);
      open.hidden = true;
      modal.append(close, widget);
      document.body.append(modal);
      modal.onclose = () => {
        marker.replaceWith(widget);
        open.hidden = false;
        modal.remove();
        open.focus();
      };
      modal.showModal();
    });
    widget.append(open);
  }
  return root;
}
