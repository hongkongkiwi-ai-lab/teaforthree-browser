import { parseTable } from "./layout.mjs";
export { parseTable };
import { csv } from "./studio/workflows.js";
const format = `[Tea for Three widget]
Include a brief answer and a Markdown table in your final text. Use leading and trailing pipes, a separator row, 2–20 options and at most 8 columns. Put short option names first, comparable numbers in separate columns with units in headers, then trade-offs, Source (full HTTPS URL or attached page citation), and Follow-up (a short question about that option). Omit unavailable columns. Never invent data or links. If a comparison is inappropriate, answer normally.`;
const visual =
  " When available, also use html_preview then html_render for a self-contained interactive T3 comparison of the same data with metric switching, ranked bars, option details and follow-up previews. Keep the Markdown table in the final message for Tea. No external scripts or automatic actions.";
export function widgetPrompt(prompt, attached) {
  return prompt + "\n\n" + format + (attached ? "" : visual);
}
export function originalPrompt(text) {
  for (const suffix of [format + visual, format]) {
    if (text.endsWith("\n\n" + suffix))
      return text.slice(0, -suffix.length - 2);
  }
  return text;
}

export function sourceUrl(value) {
  const raw = value.match(/^\[[^\]]*\]\((https:\/\/[^\s]+)\)$/i)?.[1] ?? value;
  if (!/^https:\/\/[^\s\\]+$/i.test(raw)) return;
  try {
    const url = new URL(raw);
    if (!url.username && !url.password) return url;
  } catch {}
}
function node(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}
function control(label, action) {
  const button = node("button", label);
  button.type = "button";
  button.onclick = action;
  return button;
}
export function comparison(
  { headers, rows, metrics, raw },
  draft,
  state,
  cite,
) {
  const card = node("section"),
    tools = node("div"),
    list = node("div"),
    detail = node("div");
  card.className = "comparison";
  card.setAttribute("aria-label", "Compare options");
  list.className = "compare-list";
  tools.className = "compare-tools";
  detail.className = "compare-detail";
  detail.setAttribute("aria-live", "polite");
  const picker = node("select");
  picker.setAttribute("aria-label", "Chart metric");
  metrics.forEach((values, j) => {
    if (values) picker.add(new Option(headers[j], j));
  });
  let selected = 0,
    ascending = state?.data.ascending ?? true;
  if (metrics[state?.data.metric]) picker.value = state.data.metric;
  const saved = new Set((state?.data.saved ?? []).filter((i) => rows[i]));
  const job = /job|role|position/i.test(headers[0]);
  const stages = { ...state?.data.stages };
  const shortlist = node("div");
  shortlist.className = "shortlist";
  function persist() {
    state?.save({
      stages,
      ascending,
      selected,
      metric: picker.value,
      saved: [...saved],
      table: !region.hidden,
    });
  }
  function updateShortlist() {
    shortlist.replaceChildren();
    if (!saved.size) return;
    shortlist.append(node("strong", "Shortlist · " + saved.size));
    for (const i of saved)
      shortlist.append(
        control("Remove " + rows[i][0], () => {
          saved.delete(i);
          show();
          persist();
        }),
      );
    shortlist.append(
      control("Draft shortlist for T3", () =>
        draft(
          "My shortlist from this conversation:\n" +
            [...saved]
              .map(
                (i) =>
                  "- " +
                  rows[i]
                    .map((x, j) =>
                      x && j !== follow ? headers[j] + ": " + x : "",
                    )
                    .filter(Boolean)
                    .join(" · ") +
                  (stages[i] ? " · Stage: " + stages[i] : ""),
              )
              .join("\n") +
            "\nCompare these choices and suggest next steps. Flag missing information. Do not apply, submit or contact anyone.",
        ),
      ),
    );
  }
  const follow = headers.findIndex((h) => /^follow[- ]?up$/i.test(h));
  function show() {
    const row = rows[selected];
    for (const [i, b] of buttons.entries())
      b.setAttribute("aria-pressed", String(i === selected));
    detail.replaceChildren(node("strong", row[0]));
    row.forEach((value, j) => {
      if (!j || j === follow || !value) return;
      const field = node("div");
      field.append(node("small", headers[j] + " · "));
      const url = sourceUrl(value);
      if (url) {
        const link = node("a", url.hostname + " ↗");
        link.href = url.href;
        link.title = url.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        field.append(link);
      } else if (
        /^\[\d+\]$/.test(value) &&
        cite?.[Number(value.slice(1, -1)) - 1]
      ) {
        const source = cite[Number(value.slice(1, -1)) - 1];
        field.append(control(value, () => source.click()));
      } else field.append(value);
      detail.append(field);
    });
    if (job) {
      const stage = node("select");
      stage.setAttribute("aria-label", "Application stage");
      for (const label of [
        "Considering",
        "Preparing",
        "Applied",
        "Interview",
        "Offer",
        "Closed",
        "Dismissed",
      ])
        stage.add(new Option(label, label));
      stage.value = stages[selected] || "Considering";
      stage.onchange = () => {
        stages[selected] = stage.value;
        persist();
        plot(true);
      };
      detail.append(stage);
    }
    const question =
      row[follow] ||
      "What are the main trade-offs of " +
        row[0] +
        " compared with the other options?";
    detail.append(
      control(
        saved.has(selected) ? "Remove from shortlist" : "Shortlist",
        () => {
          if (saved.has(selected)) saved.delete(selected);
          else saved.add(selected);
          show();
          persist();
        },
      ),
      node("p", question),
      control("Add to draft", () => draft(question)),
    );
    updateShortlist();
  }
  const buttons = rows.map((_, i) =>
    control("", () => {
      selected = i;
      show();
      persist();
    }),
  );
  const order = control("", () => {
    ascending = !ascending;
    plot();
  });
  function plot(restore = false) {
    const j = Number(picker.value),
      values = metrics[j];
    const indices = rows.map((_, i) => i);
    if (values)
      indices.sort((a, b) => (values[a] - values[b]) * (ascending ? 1 : -1));
    order.textContent = ascending ? "Low first ↑" : "High first ↓";
    list.replaceChildren();
    for (const i of indices) {
      const b = buttons[i];
      b.replaceChildren(
        node("span", rows[i][0] + (stages[i] ? " · " + stages[i] : "")),
      );
      if (values) {
        const bar = node("i");
        bar.style.width = (values[i] / (Math.max(...values) || 1)) * 100 + "%";
        b.append(node("span", rows[i][j]), bar);
      }
      list.append(b);
    }
    const visible = indices.find((i) => !buttons[i].hidden);
    selected =
      restore && rows[state?.data.selected]
        ? state.data.selected
        : (visible ?? indices[0]);
    show();
    detail.hidden = !region.hidden || !buttons.some((b) => !b.hidden);
    if (!restore) persist();
  }
  picker.onchange = () => plot();
  if (picker.length) tools.append(picker, order);
  else tools.append(node("strong", "Compare " + rows.length + " options"));
  const original = node("details");
  original.append(node("summary", "Original table"), node("pre", raw));
  const grid = node("table");
  grid.setAttribute("aria-label", "All options");
  const heading = grid.createTHead().insertRow();
  for (const header of headers) {
    const th = node("th", header);
    th.scope = "col";
    heading.append(th);
  }
  const body = grid.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const value of row) tr.insertCell().textContent = value;
  }
  const region = node("div");
  region.className = "compare-grid";
  region.tabIndex = 0;
  region.hidden = true;
  region.append(grid);
  const toggle = control("View table", () => {
    region.hidden = !region.hidden;
    list.hidden = tools.hidden = !region.hidden;
    detail.hidden = !region.hidden || !buttons.some((b) => !b.hidden);
    toggle.textContent = region.hidden ? "View table" : "View cards";
    persist();
  });
  const download = control("Save CSV", () => {
    const a = node("a");
    a.download = "comparison.csv";
    a.href = URL.createObjectURL(
      new Blob([csv([headers, ...rows])], { type: "text/csv;charset=utf-8" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  });
  if (rows.length > 3) {
    const filter = node("input");
    filter.type = "search";
    filter.placeholder = "Filter options";
    filter.setAttribute("aria-label", "Filter options");
    filter.oninput = () => {
      const q = filter.value.toLowerCase();
      buttons.forEach((b, i) => {
        b.hidden = !rows[i].join(" ").toLowerCase().includes(q);
        body.rows[i].hidden = b.hidden;
      });
      const first = buttons.findIndex((b) => !b.hidden);
      if (first >= 0 && buttons[selected].hidden) {
        selected = first;
        show();
        persist();
      }
      detail.hidden = !region.hidden || first < 0;
    };
    card.append(filter);
  }
  card.append(
    tools,
    list,
    detail,
    region,
    shortlist,
    toggle,
    download,
    original,
  );
  plot(true);
  if (state?.data.table) {
    region.hidden = false;
    list.hidden = detail.hidden = tools.hidden = true;
    toggle.textContent = "View cards";
  }
  return card;
}
