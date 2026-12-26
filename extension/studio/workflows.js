export async function recordSteps(op, step, urlAtReview) {
  if (op !== "end" && urlAtReview && location.href !== urlAtReview)
    return { error: "Page changed. Review again." };
  const state = (globalThis.__teaRecord ??= {});
  const safe = (e) =>
    e?.isConnected &&
    e.getClientRects().length &&
    !e.form &&
    !e.closest("[inert]") &&
    e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
    !e.closest(
      "form,[contenteditable],input,select,textarea,[hidden],[aria-hidden=true],[aria-disabled=true],:disabled",
    ) &&
    (!e.href ||
      (/^https?:/.test(e.href) &&
        (() => {
          try {
            return new URL(e.href).origin === location.origin;
          } catch {
            return false;
          }
        })() &&
        !e.hasAttribute("download") &&
        !e.target));
  const describe = (e) => ({
    label: (e.getAttribute("aria-label") || e.innerText || "")
      .trim()
      .slice(0, 90),
    tag: e.localName,
    path: location.pathname,
    destination: e.href ? new URL(e.href).pathname : "",
  });
  const selector = "a[href],button,[role=button]";
  const context = () =>
    JSON.stringify([
      document.body.innerText,
      Array.from(
        document.querySelectorAll("input:not([type=password]),textarea,select"),
        (e) => [e.checked, e.selectedIndex, e.value],
      ),
    ]);
  const fieldLabel = (e) =>
    (
      e.getAttribute("aria-label") ||
      e.labels?.[0]?.innerText ||
      e.placeholder ||
      ""
    )
      .trim()
      .slice(0, 90);
  const eligible = (e) =>
    e instanceof HTMLInputElement &&
    ["text", "search"].includes(e.type) &&
    !e.readOnly &&
    !e.form &&
    !e.closest("form,[contenteditable],[hidden],[aria-hidden=true],[inert]") &&
    !e.matches(":disabled") &&
    e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
    !!fieldLabel(e) &&
    !/password|secret|token|credit|card|pin\b|otp|auth|passcode|security|cvc|cvv|one.time/i.test(
      [fieldLabel(e), e.id, e.name, e.autocomplete, e.placeholder].join(" "),
    );

  if (op === "start") {
    state.controller?.abort();
    const c = (state.controller = new AbortController());
    state.steps = [];
    if (step.fields)
      document.addEventListener(
        "change",
        (event) => {
          const e = event.target;
          if (event.isTrusted && state.steps.length < 20 && eligible(e))
            state.steps.push({
              tag: "input",
              label: fieldLabel(e),
              path: location.pathname,
              type: e.type,
            });
        },
        { capture: true, signal: c.signal },
      );
    document.addEventListener(
      "click",
      (event) => {
        const e = event.target.closest?.(selector);
        if (!event.isTrusted || !e || !safe(e) || state.steps.length >= 20)
          return;
        const s = describe(e);
        if (s.label) state.steps.push(s);
      },
      { capture: true, signal: c.signal },
    );
    setTimeout(() => c.abort(), 120000);
    return true;
  }
  if (op === "end") {
    state.controller?.abort();
    const steps = state.steps || [];
    delete state.steps;
    return steps;
  }
  if (op === "dry") {
    if (step.origin !== location.origin || location.pathname !== step.path)
      return "Different site or path";
    if (step.tag === "input") {
      const fields = [...document.querySelectorAll("input")].filter(
        (e) =>
          eligible(e) && fieldLabel(e) === step.label && e.type === step.type,
      );
      return fields.length !== 1
        ? "Missing or ambiguous"
        : fields[0].value
          ? "Already filled"
          : "Ready";
    }
    const matches = [...document.querySelectorAll(selector)].filter(
      (e) =>
        safe(e) &&
        Object.entries(describe(e)).every(([key, v]) => step[key] === v),
    );
    return matches.length === 1 ? "Ready" : "Missing or ambiguous";
  }
  if (op === "expect") return document.body.innerText.includes(step.expected);
  if (op === "preview") {
    if (step.origin !== location.origin) return { error: "Site changed." };
    delete step.origin;
  }
  if (step.tag === "input") {
    const fields = [...document.querySelectorAll("input")].filter(
      (e) =>
        eligible(e) && fieldLabel(e) === step.label && e.type === step.type,
    );
    const e = fields[0];
    if (fields.length !== 1 || e.value || location.pathname !== step.path)
      return { error: "Find one empty matching field first." };
    if (op === "preview") {
      state.target = { e, context: context(), page: location.href };
      e.scrollIntoView({ block: "center" });
      e.animate(
        [
          { outline: "4px solid #207464" },
          { outline: "2px solid transparent" },
        ],
        { duration: 3500 },
      );
      return true;
    }
    const target = state.target;
    delete state.target;
    if (
      op !== "click" ||
      target?.e !== e ||
      target.context !== context() ||
      target.page !== location.href ||
      !step.value ||
      step.value.length > 500 ||
      globalThis.__teaActivity?.id !== step.job ||
      globalThis.__teaActivity.paused
    )
      return { error: "Field changed or workflow paused." };
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set.call(e, step.value);
    e.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 300));
    if (!e.isConnected || e.value !== step.value)
      return { error: "Field value unconfirmed." };
    return "Field value verified.";
  }
  const matches = [...document.querySelectorAll(selector)].filter(
    (e) =>
      safe(e) &&
      Object.entries(describe(e)).every(([key, value]) => step[key] === value),
  );
  if (matches.length !== 1)
    return { error: "Target missing or ambiguous. Stopped." };
  const e = matches[0];
  if (op === "preview") {
    state.target = { e, context: context(), href: e.href, page: location.href };
    e.scrollIntoView({ block: "center" });
    e.animate(
      [{ outline: "4px solid #d18939" }, { outline: "2px solid #207464" }],
      { duration: 4000 },
    );
    return true;
  }
  const t = state.target;
  delete state.target;
  if (
    t?.e !== e ||
    t.context !== context() ||
    t.href !== e.href ||
    location.href !== t.page
  )
    return { error: "The target changed." };
  if (
    op !== "click" ||
    !step.job ||
    globalThis.__teaActivity?.id !== step.job ||
    globalThis.__teaActivity.paused
  )
    return { error: "Workflow paused." };
  const before = () =>
    JSON.stringify([
      e.isConnected,
      e.innerText,
      e.disabled,
      e.getAttribute("aria-pressed"),
      e.getAttribute("aria-expanded"),
      location.href,
    ]);
  const initial = before();
  e.click();
  await new Promise((r) => setTimeout(r, 350));
  return before() === initial
    ? "No control change detected."
    : "The control or URL changed.";
}
export function regression(flow) {
  const q = JSON.stringify;
  return [
    "import {chromium} from 'patchright';",
    "import assert from 'node:assert/strict';",
    "const browser=await chromium.launch({headless:true,channel:'chromium'});",
    "try {",
    "const page=await browser.newPage();",
    "await page.goto(" +
      q(flow.origin + (flow.path ?? flow.steps[0].path)) +
      ");",
    "page.setDefaultTimeout(4000);",
    "assert.equal(new URL(page.url()).origin," + q(flow.origin) + ");",
    ...flow.steps.flatMap((s, i) =>
      s.tag === "input"
        ? [
            "assert.equal(new URL(page.url()).origin," + q(flow.origin) + ");",
            "assert.equal(new URL(page.url()).pathname," + q(s.path) + ");",
            "assert.ok(process.env.TEA_FIELD_" +
              (i + 1) +
              ", 'Provide synthetic test data in TEA_FIELD_" +
              (i + 1) +
              "');",
            "await page.getByRole(" +
              q(s.type === "search" ? "searchbox" : "textbox") +
              ",{name:" +
              q(s.label) +
              ",exact:true}).fill(process.env.TEA_FIELD_" +
              (i + 1) +
              ");",
          ]
        : [
            "assert.equal(new URL(page.url()).origin," + q(flow.origin) + ");",
            "assert.equal(new URL(page.url()).pathname," + q(s.path) + ");",
            "await page.getByRole(" +
              q(s.tag === "a" ? "link" : "button") +
              ",{name:" +
              q(s.label) +
              ",exact:true}).click();",
          ],
    ),
    ...(flow.expected
      ? [
          "assert.equal(new URL(page.url()).origin," + q(flow.origin) + ");",
          "const target=page.locator(" + q(flow.selector || "body") + ");",
          "await target.waitFor({state:'visible'});",
          "assert.ok((await target.innerText()).includes(" +
            q(flow.expected) +
            "),'Expected text missing');",
        ]
      : ["// Add an assertion for the expected business outcome."]),
    "} finally { await browser.close(); }",
  ].join("\n");
}
export function csv(rows) {
  return rows
    .map((row) =>
      row
        .map((value) => {
          const text = String(value);
          return (
            '"' +
            (/^[\s\u0000-\u001f]*[=+@-]/.test(text) ? "'" : "") +
            text.replaceAll('"', '""') +
            '"'
          );
        })
        .join(","),
    )
    .join("\r\n");
}
export function diff(oldText, newText) {
  const lines = (s) => new Set(s.split("\n").filter(Boolean));
  const a = lines(oldText),
    b = lines(newText);
  return (
    [
      ...[...a].filter((s) => !b.has(s)).map((s) => "- " + s),
      ...[...b].filter((s) => !a.has(s)).map((s) => "+ " + s),
    ].join("\n") || "No added or removed lines."
  );
}
export async function gif(frames) {
  const { GIFEncoder, quantize, applyPalette } = await import("./gifenc.js");
  const out = GIFEncoder();
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d", { willReadFrequently: true });
  for (const frame of frames) {
    const img = new Image();
    img.src = frame;
    await img.decode();
    if (frame === frames[0]) {
      canvas.width = Math.min(720, img.width);
      canvas.height = Math.max(
        1,
        Math.min(800, Math.round((canvas.width * img.height) / img.width)),
      );
    }
    const { width: w, height: h } = canvas;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    const scale = Math.min(w / img.width, h / img.height);
    ctx.drawImage(img, 0, 0, img.width * scale, img.height * scale);
    const { data } = ctx.getImageData(0, 0, w, h),
      palette = quantize(data, 128);
    out.writeFrame(applyPalette(data, palette), w, h, { palette, delay: 1100 });
  }
  out.finish();
  return new Blob([out.bytes()], { type: "image/gif" });
}

// Local exports use only inert DOM text and stylesheet literals.
export function exportPage(title, sections) {
  const doc = document.implementation.createHTMLDocument(title);
  const meta = doc.createElement("meta");
  meta.charset = "utf-8";
  doc.head.prepend(meta);
  const style = doc.createElement("style");
  style.textContent = `
 html{scroll-snap-type:y proximity;background:#faf8f0;color:#153e35;font:clamp(17px,2.1vw,32px)/1.55 system-ui}
 body{margin:0}section{box-sizing:border-box;padding:7vw;min-height:100vh;scroll-snap-align:start;overflow-wrap:anywhere;white-space:pre-wrap}
 section+section{border-top:1px solid #b6c1ac}small{font-size:.6em;letter-spacing:.1em}h1{line-height:1.12}
 meter{width:100%;display:block;margin:.2em 0 .6em}
 @media print{section{break-before:page;min-height:auto;padding:1cm}section:first-child{break-before:auto}}
 `;
  doc.head.append(style);
  sections.forEach(({ heading, body, values }, i) => {
    const section = doc.createElement("section");
    const add = (tag, text) => {
      const n = doc.createElement(tag);
      n.textContent = text;
      section.append(n);
      return n;
    };
    add("small", "TEA FOR THREE    /    " + (i + 1) + " OF " + sections.length);
    add("h1", heading);
    if (values) {
      const max = Math.max(1, ...values.map((x) => x.number));
      for (const { label, number } of values) {
        const line = add("label", label + "   ·   " + number);
        const meter = doc.createElement("meter");
        meter.max = max;
        meter.value = number;
        line.append(meter);
      }
    }
    add("p", body);
    doc.body.append(section);
  });
  return "<!doctype html>" + doc.documentElement.outerHTML;
}
export function chartValues(rows, column) {
  if (rows.length < 2 || rows.length > 41)
    throw Error("Use a header and 1–40 data rows.");
  return rows.slice(1).map((r) => {
    const value = r[column]?.trim();
    if (
      !r[0] ||
      !/^\d+(\.\d+)?$/.test(value) ||
      !Number.isFinite(Number(value))
    )
      throw Error("Choose a column containing only nonnegative numbers.");
    return { label: r[0], number: Number(value) };
  });
}
