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

function cells(line) {
  const value = line.trim();
  if (!value.startsWith("|") || !value.endsWith("|") || value.length > 4096)
    return [];
  return value
    .slice(1, -1)
    .split(/(?<!\\)\|/)
    .map((x) => x.trim().replaceAll("\\|", "|"));
}
function metric(values) {
  let unit;
  const numbers = [];
  for (const value of values) {
    const match = value.match(
      /^([$€£¥]?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*(%|min|km|kg|ms|hrs?|days?|GB|MB|USD|HKD)?$/i,
    );
    if (!match) return;
    const current = match[1] + (match[4] ?? "");
    if (unit !== undefined && unit !== current) return;
    unit = current;
    const number = Number(
      match[2].replaceAll(",", "") + "." + (match[3] ?? "0"),
    );
    if (!Number.isFinite(number)) return;
    numbers.push(number);
  }
  return numbers;
}
export function parseTable(text) {
  if (text.length > 100000) return;
  const lines = text.split(/\r?\n/);
  let fence;
  for (let i = 0; i < lines.length - 2; i++) {
    const marker = lines[i].trimStart().match(/^`{3,}|^~{3,}/)?.[0];
    if (marker) {
      if (!fence) fence = marker;
      else if (marker.startsWith(fence)) fence = null;
      continue;
    }
    if (fence) continue;
    const headers = cells(lines[i]),
      divider = cells(lines[i + 1]);
    if (
      headers.length < 2 ||
      headers.length > 8 ||
      headers.some((x) => !x) ||
      divider.length !== headers.length ||
      !divider.every((x) => /^:?-{3,}:?$/.test(x))
    )
      continue;
    let end = i + 2;
    const rows = [];
    while (end < lines.length && lines[end].trimStart().startsWith("|")) {
      const row = cells(lines[end++]);
      if (rows.length === 20 || row.length !== headers.length || !row[0])
        return;
      rows.push(row);
    }
    if (rows.length < 2) return;
    const metrics = headers.map((_, j) =>
      j ? metric(rows.map((row) => row[j])) : undefined,
    );
    return {
      headers,
      rows,
      metrics,
      before: lines.slice(0, i).join("\n"),
      after: lines.slice(end).join("\n"),
      raw: lines.slice(i, end).join("\n"),
    };
  }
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
export function comparison({ headers, rows, metrics, raw }, draft) {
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
    ascending = true;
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
      } else field.append(value);
      detail.append(field);
    });
    const question =
      row[follow] ||
      "What are the main trade-offs of " +
        row[0] +
        " compared with the other options?";
    detail.append(
      node("p", question),
      control("Add to draft", () => draft(question)),
    );
  }
  const buttons = rows.map((_, i) =>
    control("", () => {
      selected = i;
      show();
    }),
  );
  const order = control("", () => {
    ascending = !ascending;
    plot();
  });
  function plot() {
    const j = Number(picker.value),
      values = metrics[j];
    const indices = rows.map((_, i) => i);
    if (values)
      indices.sort((a, b) => (values[a] - values[b]) * (ascending ? 1 : -1));
    order.textContent = ascending ? "Low first ↑" : "High first ↓";
    list.replaceChildren();
    for (const i of indices) {
      const b = buttons[i];
      b.replaceChildren(node("span", rows[i][0]));
      if (values) {
        const bar = node("i");
        bar.style.width = (values[i] / (Math.max(...values) || 1)) * 100 + "%";
        b.append(node("span", rows[i][j]), bar);
      }
      list.append(b);
    }
    selected = indices[0];
    show();
  }
  picker.onchange = plot;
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
    list.hidden = detail.hidden = tools.hidden = !region.hidden;
    toggle.textContent = region.hidden ? "View table" : "View cards";
  });
  card.append(tools, list, detail, region, toggle, original);
  plot();
  return card;
}
