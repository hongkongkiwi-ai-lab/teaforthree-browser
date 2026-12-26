// Chrome serializes this function. Keep all page access in the isolated world.
export async function documentTool(op, data = {}, urlAtReview) {
  if (
    urlAtReview &&
    location.href !== urlAtReview &&
    !["stop", "undo"].includes(op)
  )
    return { error: "Page changed. Review again." };
  const fail = (reason) => ({ error: reason });
  if (!/^https?:$/.test(location.protocol) || !document.body)
    return fail("Choose an HTTP or HTTPS page.");
  const state = (globalThis.__teaStudio ??= {});
  const blocked =
    "[hidden],[inert],[aria-hidden=true],script,style,noscript,template,input,textarea,select,[role=textbox],[contenteditable]:not([contenteditable=false])";
  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
  const visible = (e) =>
    e &&
    e.isConnected &&
    !e.closest(blocked) &&
    e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !==
      false;
  const url = location.origin + location.pathname;
  const title = document.title.slice(0, 150);
  const info = { url, title };
  function extract(root, limit = 200000) {
    let text = "",
      nodes = 0,
      reason = "",
      last;
    const walk = (parent) => {
      const w = document.createTreeWalker(
        parent,
        NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
      );
      let n;
      while (!reason && (n = w.nextNode())) {
        if (++nodes > 60000) {
          reason = "Traversal limit";
          break;
        }
        if (n.shadowRoot && visible(n)) walk(n.shadowRoot);
        if (
          n.nodeType !== 3 ||
          !n.parentElement ||
          !clean(n.data) ||
          !visible(n.parentElement)
        )
          continue;
        const group =
          n.parentElement.closest(
            "p,li,h1,h2,h3,h4,h5,h6,pre,td,th,tr,div,section,article,blockquote",
          ) || n.parentElement;
        const line =
          group === last
            ? " "
            : group !== root && group.matches("td,th")
              ? " | "
              : "\n";
        const prefix =
          last !== group && /^H[1-6]$/.test(group.tagName)
            ? "#".repeat(+group.tagName[1]) + " "
            : "";
        text += line + prefix + (group.matches("pre") ? n.data : clean(n.data));
        last = group;
        if (text.length > limit) {
          reason = "Character limit";
          text = text.slice(0, limit);
        }
      }
    };
    walk(root);
    return { text: text.trim(), reason };
  }
  const fields = () =>
    [...document.querySelectorAll("input,textarea,select")].filter(
      (e) =>
        !e.disabled &&
        !e.readOnly &&
        e.getClientRects().length &&
        e.checkVisibility?.({
          checkOpacity: true,
          checkVisibilityCSS: true,
        }) !== false &&
        !e.closest("[inert],[hidden],[aria-hidden=true]") &&
        !/pass|otp|secret|token|card|payment|credit|security|auth|pin\b|code|cvv|account.number|ssn/i.test(
          [
            e.name,
            e.id,
            e.autocomplete,
            e.labels?.[0]?.innerText,
            e.placeholder,
            e.ariaLabel,
          ].join(" "),
        ) &&
        [
          "text",
          "textarea",
          "email",
          "search",
          "url",
          "date",
          "number",
          "select-one",
          "radio",
          "checkbox",
        ].includes(e.type),
    );
  const name = (e) =>
    clean(
      e.ariaLabel ||
        e.labels?.[0]?.innerText ||
        e.placeholder ||
        e.name ||
        e.innerText,
    ).slice(0, 110);
  const label = (e) => ({
    name: name(e),
    type: e.type || e.localName,
    options: e.options
      ? [...e.options]
          .filter((o) => !o.disabled)
          .slice(0, 80)
          .map((o) => o.text)
      : undefined,
  });
  if (op === "read") {
    const root =
      (data.article && document.querySelector("article,main,[role=main]")) ||
      document.body;
    return {
      ...info,
      ...extract(root),
      frames: document.querySelectorAll("iframe").length,
      article: root !== document.body,
    };
  }
  if (op === "find") {
    const query = clean(data.quote);
    if (!query) return fail("Choose a quote.");
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walk.nextNode())) {
      if (!visible(n.parentElement)) continue;
      const i = n.data.indexOf(query);
      if (i < 0) continue;
      const r = new Range();
      r.setStart(n, i);
      r.setEnd(n, i + query.length);
      n.parentElement.scrollIntoView({ block: "center" });
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      return true;
    }
    return fail(
      "No exact match in one visible text node. Try a shorter passage.",
    );
  }
  if (op === "tables") {
    return [...document.querySelectorAll("table")]
      .filter(visible)
      .slice(0, 10)
      .map((t, i) => ({
        name: clean(t.caption?.innerText || t.ariaLabel || "Table " + (i + 1)),
        total: t.rows.length,
        rows: [...t.rows]
          .filter(visible)
          .slice(0, 500)
          .map((r) =>
            [...r.cells]
              .slice(0, 40)
              .map((c) => (visible(c) ? extract(c, 512).text : "")),
          ),
      }));
  }
  if (op === "pick") {
    state.cancelPick?.();
    return new Promise((resolve) => {
      const overlay = document.createElement("div");
      overlay.style.cssText =
        "position:fixed;pointer-events:none;z-index:2147483647;border:2px solid #0e9166;background:#30b68c20;border-radius:4px";
      document.documentElement.append(overlay);
      const controller = new AbortController();
      const options = { capture: true, signal: controller.signal };
      const done = (result) => {
        clearTimeout(timeout);
        controller.abort();
        overlay.remove();
        delete state.cancelPick;
        resolve(result);
      };
      const timeout = setTimeout(() => done(fail("Picker timed out.")), 30000);
      state.cancelPick = () => done(fail("Picker canceled."));
      addEventListener(
        "keydown",
        (e) => {
          if (e.key === "Escape") state.cancelPick();
        },
        options,
      );
      addEventListener(
        "pointermove",
        (e) => {
          const r = e.target.getBoundingClientRect();
          Object.assign(overlay.style, {
            left: r.x + "px",
            top: r.y + "px",
            width: r.width + "px",
            height: r.height + "px",
          });
        },
        options,
      );
      addEventListener(
        "click",
        (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
          const node = e.target;
          if (!visible(node) || !(node instanceof HTMLElement))
            return done(fail("Choose non-editable content."));
          const cs = getComputedStyle(node),
            r = node.getBoundingClientRect();
          const css = Object.fromEntries(
            [
              "color",
              "background-color",
              "font-family",
              "font-size",
              "font-weight",
              "line-height",
              "margin",
              "padding",
              "display",
              "gap",
              "border-radius",
            ].map((k) => [k, cs.getPropertyValue(k)]),
          );
          const key = crypto.getRandomValues(new Uint32Array(4)).join("-");
          state.picked = { node, key, page: location.href };
          const path = [];
          for (let p = node; p && path.length < 6; p = p.parentElement)
            path.unshift(
              p.localName +
                ":nth-of-type(" +
                ([...(p.parentElement?.children || [p])]
                  .filter((x) => x.localName === p.localName)
                  .indexOf(p) +
                  1) +
                ")",
            );
          done({
            ...info,
            key,
            selector: path.join(" > "),
            text: extract(node, 4000).text,
            css,
            width: r.width,
            height: r.height,
            viewport: [innerWidth, innerHeight],
          });
        },
        options,
      );
    });
  }
  if (op === "design") {
    const p = state.picked;
    if (
      !p ||
      p.key !== data.key ||
      p.page !== location.href ||
      !visible(p.node)
    )
      return fail("Pick this element again.");
    state.undo?.();
    const styles = p.node.style;
    const prior = ["font-size", "padding", "color"].map((k) => [
      k,
      styles.getPropertyValue(k),
      styles.getPropertyPriority(k),
    ]);
    if (data.font)
      styles.setProperty(
        "font-size",
        Math.min(128, Math.max(8, +data.font)) + "px",
        "important",
      );
    if (data.padding)
      styles.setProperty(
        "padding",
        Math.min(160, Math.max(0, +data.padding)) + "px",
        "important",
      );
    if (/^#[a-f0-9]{6}$/i.test(data.color))
      styles.setProperty("color", data.color, "important");
    const undo = () => {
      for (const [k, v, priority] of prior) styles.setProperty(k, v, priority);
      clearTimeout(timer);
      delete state.undo;
    };
    const timer = setTimeout(undo, 30000);
    state.undo = undo;
    return true;
  }
  if (op === "undo") {
    state.undo?.();
    return true;
  }
  if (op === "diagnose") {
    const resources = performance
      .getEntriesByType("resource")
      .slice(-80)
      .map((r) => [
        r.initiatorType,
        new URL(r.name, location.href).origin,
        r.responseStatus || "unknown",
        Math.round(r.duration) + "ms",
      ]);
    return {
      ...info,
      resources,
      checks: {
        language: document.documentElement.lang || null,
        horizontalOverflow:
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth + 1,
        positiveTabIndex: [...document.querySelectorAll("[tabindex]")].filter(
          (e) => e.tabIndex > 0,
        ).length,
        emptyLinks: [...document.links].filter(
          (e) =>
            visible(e) &&
            !e.innerText.trim() &&
            !e.getAttribute("aria-label") &&
            !e.hasAttribute("aria-labelledby") &&
            !e.querySelector("img[alt]"),
        ).length,
        duplicateIds:
          document.querySelectorAll("[id]").length -
          new Set([...document.querySelectorAll("[id]")].map((e) => e.id)).size,
      },
      errors: state.errors || [],
      viewport: [innerWidth, innerHeight],
      brokenImages: [...document.images].filter(
        (i) => i.complete && !i.naturalWidth,
      ).length,
      missingAlt: document.querySelectorAll("img:not([alt])").length,
      unlabeled: fields().filter((e) => !name(e)).length,
      headings: [...document.querySelectorAll("h1,h2,h3")]
        .filter(visible)
        .slice(0, 40)
        .map((e) => e.tagName + " " + extract(e, 150).text),
    };
  }
  if (op === "stop") {
    state.monitor?.abort();
    state.errors = [];
    return true;
  }
  if (op === "monitor") {
    state.monitor?.abort();
    state.errors = [];
    const c = (state.monitor = new AbortController());
    for (const event of ["error", "unhandledrejection"])
      addEventListener(
        event,
        (e) => {
          if (state.errors.length < 40)
            state.errors.push({
              event,
              type: (e.error || e.reason)?.name || "Error",
              line: e.lineno || null,
              time: new Date().toISOString(),
            });
        },
        { signal: c.signal },
      );
    setTimeout(() => c.abort(), 60000);
    return true;
  }
  if (op === "forms") {
    const controls = fields()
      .filter((e) => name(e))
      .slice(0, 40);
    const key = crypto.getRandomValues(new Uint32Array(4)).join("-");
    state.form = {
      controls,
      key,
      page: location.href,
      summary: document.body.innerText,
      values: controls.map((e) => [
        e.value,
        e.checked,
        JSON.stringify(label(e)),
        e.form?.action,
      ]),
    };
    return { ...info, key, fields: controls.map(label) };
  }
  if (op === "fill") {
    const f = state.form;
    if (!f || f.page !== location.href || f.key !== data.key)
      return fail("Review the form again.");
    delete state.form;
    if (
      f.summary !== document.body.innerText ||
      f.controls.some(
        (e, i) => f.values[i][0] !== e.value || f.values[i][1] !== e.checked,
      )
    )
      return fail("Form changed. No fields updated.");
    const changes = data.changes.map(([i, v]) => {
      const e = f.controls[i],
        old = f.values[i];
      if (
        !e ||
        !fields().includes(e) ||
        old[0] !== e.value ||
        old[1] !== e.checked ||
        old[2] !== JSON.stringify(label(e)) ||
        old[3] !== e.form?.action
      )
        return null;
      return { e, v, i };
    });
    if (changes.includes(null)) return fail("Form changed. No fields updated.");
    const report = [];
    for (const { e, v, i } of changes) {
      if (
        !fields().includes(e) ||
        JSON.stringify(label(e)) !== f.values[i][2] ||
        e.form?.action !== f.values[i][3] ||
        e.value !== f.values[i][0] ||
        e.checked !== f.values[i][1]
      )
        break;
      const prop = ["checkbox", "radio"].includes(e.type) ? "checked" : "value";
      const value = e.options
        ? [...e.options].find((o) => !o.disabled && o.text === v)?.value
        : v;
      if (value === undefined) break;
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), prop).set.call(
        e,
        value,
      );
      for (const t of ["input", "change"])
        e.dispatchEvent(new Event(t, { bubbles: true }));
      report.push(
        name(e) +
          ": " +
          (e.isConnected && e[prop] === value && e.validity.valid
            ? "set"
            : "check manually"),
      );
    }
    return report;
  }
  if (op === "navigate") {
    if (data.direction === "down" || data.direction === "up")
      scrollBy(0, innerHeight * 0.8 * (data.direction === "up" ? -1 : 1));
    else if (data.direction === "top") scrollTo(0, 0);
    return true;
  }
  return fail("Unknown page operation.");
}
