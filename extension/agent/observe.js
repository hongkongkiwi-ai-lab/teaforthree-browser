// Runs in an isolated world. References are opaque and only meaningful in this document.
export async function observePage(request) {
  const { op, key, url } = request,
    fail = (error) => ({ error });
  if (
    location.href !== url ||
    !/^https?:$/.test(location.protocol) ||
    !document.body
  )
    return fail("Page changed. Review this tab again.");
  if (op === "identity") return true;
  const cache = (globalThis.__teaObservations ??= new Map());
  const hidden =
    "[hidden],[aria-hidden=true],[inert],template,script,style,noscript";
  const editor =
    "input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox]";
  const visible = (e) =>
    !!(
      e?.isConnected &&
      e.getClientRects().length &&
      !e.closest(hidden) &&
      e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    );
  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
  const secret =
    /password|credential|passcode|security code|one.time|credit card|card number|otp|\bpin\b|cvv|secret|api.key|token|verification code/i;
  const label = (e) =>
    clean(
      e.getAttribute("aria-label") ||
        e
          .getAttribute("aria-labelledby")
          ?.split(/\s+/)
          .map((id) => document.getElementById(id)?.innerText)
          .join(" ") ||
        e.labels?.[0]?.innerText ||
        e.placeholder ||
        e.alt ||
        e.title ||
        (!e.matches(editor) && e.innerText) ||
        "",
    ).slice(0, 120);
  const eligible = (e) =>
    visible(e) &&
    !e.closest(":disabled,[aria-disabled=true]") &&
    !secret.test(
      [label(e), e.name, e.id, e.autocomplete, e.placeholder].join(" "),
    ) &&
    !e.closest("[contenteditable],[role=textbox]") &&
    !e.querySelector(editor) &&
    (!e.matches("input") ||
      [
        "text",
        "search",
        "email",
        "url",
        "checkbox",
        "radio",
        "number",
        "date",
      ].includes(e.type));
  const signIn = [
    ...document.querySelectorAll(
      "input[type=password],input[autocomplete=one-time-code]",
    ),
  ].some(visible);
  if (signIn && op !== "quote")
    return fail("Sign in yourself in the original tab, then capture it again.");
  const state = () =>
    JSON.stringify([
      document.body.innerText,
      ...Array.from(document.querySelectorAll("input,textarea,select"))
        .filter(eligible)
        .map((e) => [e.name, e.value, e.checked, e.selectedIndex]),
    ]);
  const actionInfo = (e) => {
    let to;
    if (e.matches("a[href]")) {
      let link;
      try {
        link = new URL(e.href, location.href);
      } catch {
        return;
      }
      if (
        !/^https?:$/.test(link.protocol) ||
        link.password ||
        link.username ||
        e.hasAttribute("download") ||
        [...link.searchParams.keys()].some((k) =>
          /token|password|code|auth|key|session|secret|signature|redirect|returnurl/i.test(
            k,
          ),
        ) ||
        (link.hash && !/^#[a-zA-Z0-9_-]{1,64}$/.test(link.hash))
      )
        return;
      to = link.origin + link.pathname;
    }
    const role =
      e.getAttribute("role") ||
      {
        a: "link",
        button: "button",
        select: "combobox",
        textarea: "textbox",
        input: ["checkbox", "radio"].includes(e.type) ? e.type : "textbox",
      }[e.localName] ||
      e.localName;
    return {
      role,
      label: label(e),
      to,
      parameters: to && to !== e.href ? true : undefined,
      expanded: e.getAttribute("aria-expanded") ?? undefined,
      checked: e.matches("input[type=checkbox],input[type=radio]")
        ? e.checked
        : undefined,
      options: e.options
        ? [...e.options]
            .filter((o) => !o.disabled)
            .slice(0, 30)
            .map((o) => o.text)
        : undefined,
    };
  };
  if (op === "capture") {
    const refs = new Map(),
      controls = [],
      chunks = [];
    let visited = 0,
      total = 0,
      partial = false;
    const inView = (e) => {
      if (!request.viewport) return true;
      const b = e.getBoundingClientRect();
      return (
        b.bottom > 0 &&
        b.right > 0 &&
        b.top < innerHeight &&
        b.left < innerWidth
      );
    };
    const walk = (root) => {
      const tree = document.createTreeWalker(
        root,
        NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
      );
      let n;
      while ((n = tree.nextNode())) {
        if (++visited > 35000 || total >= 30000) {
          partial = true;
          break;
        }
        if (n.nodeType === 1) {
          if (n.shadowRoot && visible(n)) walk(n.shadowRoot);
          if (
            controls.length < 80 &&
            n.matches(
              "button,a[href],input,textarea,select,[role=button],[role=tab],[role=option],[role=menuitem],[draggable=true]",
            ) &&
            eligible(n) &&
            inView(n)
          ) {
            const info = actionInfo(n);
            if (info?.label) {
              const id = "E" + (controls.length + 1);
              refs.set(id, {
                e: n,
                info: JSON.stringify(info),
                href: n.href,
                form: n.form?.action,
              });
              controls.push({ id, ...info });
            }
          }
          continue;
        }
        const p = n.parentElement;
        if (
          !p ||
          p.closest(editor) ||
          !clean(n.data) ||
          !visible(p) ||
          !inView(p)
        )
          continue;
        if (request.viewport) {
          const range = new Range();
          range.selectNodeContents(n);
          const b = range.getBoundingClientRect();
          if (
            b.bottom <= 0 ||
            b.top >= innerHeight ||
            b.right <= 0 ||
            b.left >= innerWidth
          )
            continue;
        }
        const value = clean(n.data).slice(0, 30000 - total);
        if (value.length < clean(n.data).length) partial = true;
        chunks.push(value);
        total += value.length + 1;
      }
    };
    walk(document.body);
    if (cache.size >= 12) cache.delete(cache.keys().next().value);
    cache.set(key, { refs, state: state(), expires: Date.now() + 300000 });
    setTimeout(() => cache.delete(key), 300000);
    return {
      title: document.title.slice(0, 150),
      url: location.origin + location.pathname,
      text: chunks.join("\n"),
      controls,
      partial: partial || !!request.viewport,
      viewport: !!request.viewport,
      frames: document.querySelectorAll("iframe").length,
    };
  }
  if (op === "quote") {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      if (!visible(n.parentElement) || n.parentElement.closest(editor))
        continue;
      const idx = n.data.indexOf(request.quote);
      if (idx < 0) continue;
      const r = new Range();
      r.setStart(n, idx);
      r.setEnd(n, idx + request.quote.length);
      n.parentElement.scrollIntoView({ block: "center", behavior: "smooth" });
      n.parentElement.animate(
        [
          { outline: "4px solid #287464", outlineOffset: "4px" },
          { outline: "2px solid transparent", outlineOffset: "10px" },
        ],
        { duration: 3500 },
      );
      if (
        document.activeElement instanceof HTMLElement &&
        document.activeElement !== document.body
      )
        document.activeElement.blur();
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
      return true;
    }
    return fail("Quote changed or spans multiple elements.");
  }
  const entry = cache.get(key);
  if (!entry || entry.expires < Date.now() || entry.state !== state())
    return fail("Page details changed or expired. Capture again.");
  const get = (id) => {
    const ref = entry.refs.get(id),
      e = ref?.e;
    if (
      !e ||
      !eligible(e) ||
      JSON.stringify(actionInfo(e)) !== ref.info ||
      e.href !== ref.href ||
      e.form?.action !== ref.form
    )
      return;
    return e;
  };
  const a = request.action;
  if (
    a.kind === "scroll" &&
    ["up", "down", "top", "bottom"].includes(a.value)
  ) {
    if (op === "check") return true;
    if (op !== "apply") return fail("Invalid scroll.");
    cache.delete(key);
    const y = scrollY;
    const top = {
      up: y - innerHeight * 0.85,
      down: y + innerHeight * 0.85,
      top: 0,
      bottom: document.documentElement.scrollHeight,
    }[a.value];
    window.scrollTo({ top, behavior: "instant" });
    await new Promise((r) => setTimeout(r, 350));
    return scrollY === y
      ? "Scroll position unchanged."
      : "Scrolled " + a.value + ". Review the visible section.";
  }
  const e = get(a.id);
  if (!e) return fail("Target changed. Capture again.");
  if (op === "check" && a.kind === "open")
    return e.href || fail("Missing destination.");
  if (op === "check") return true;
  if (op !== "apply") return fail("Unknown operation.");
  cache.delete(key);
  const event = (name, options = {}) =>
    new MouseEvent(name, {
      bubbles: true,
      cancelable: true,
      view: window,
      ...options,
    });
  if (a.kind === "highlight") {
    e.scrollIntoView({ block: "center" });
    e.animate(
      [{ outline: "4px solid #e39c35" }, { outline: "3px solid #24755b" }],
      { duration: 4000 },
    );
    return "Highlighted.";
  }
  if (a.kind === "hover") {
    for (const n of ["mouseover", "mouseenter", "mousemove"])
      e.dispatchEvent(event(n));
  } else if (
    a.kind === "key" &&
    [
      "ArrowDown",
      "ArrowUp",
      "ArrowLeft",
      "ArrowRight",
      "Escape",
      "Home",
      "End",
    ].includes(a.value)
  ) {
    e.focus();
    for (const type of ["keydown", "keyup"])
      e.dispatchEvent(
        new KeyboardEvent(type, {
          key: a.value,
          bubbles: true,
          cancelable: true,
        }),
      );
  } else if (a.kind === "drag" && e.draggable) {
    const dest = get(a.value);
    if (!dest || dest === e)
      return fail("Choose a different visible drop target.");
    const dt = new DataTransfer();
    for (const [node, type] of [
      [e, "dragstart"],
      [dest, "dragenter"],
      [dest, "dragover"],
      [dest, "drop"],
      [e, "dragend"],
    ])
      node.dispatchEvent(
        new DragEvent(type, {
          dataTransfer: dt,
          bubbles: true,
          cancelable: true,
        }),
      );
  } else if (
    a.kind === "fill" &&
    e.matches("textarea,input:not([type=checkbox],[type=radio])") &&
    !e.readOnly &&
    !e.value &&
    a.value
  ) {
    const proto =
      e.localName === "input"
        ? HTMLInputElement.prototype
        : HTMLTextAreaElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(e, a.value);
    e.dispatchEvent(new Event("input", { bubbles: true }));
  } else if (a.kind === "select" && e.matches("select:not([multiple])")) {
    const options = [...e.options].filter(
      (o) => o.text === a.value && !o.disabled,
    );
    if (options.length !== 1) return fail("The option is ambiguous.");
    e.value = options[0].value;
    e.dispatchEvent(new Event("input", { bubbles: true }));
    e.dispatchEvent(new Event("change", { bubbles: true }));
  } else if (
    a.kind === "click" &&
    !e.matches("textarea,select,input:not([type=checkbox],[type=radio])") &&
    !e.matches("a[href]")
  ) {
    if (
      /\b(pay|purchase|buy|delete|erase|transfer|trade|authorize|sign in|subscribe|place order|confirm order|send|post|publish|submit|share|invite|sign up|remove account|change password|book now)\b/i.test(
        label(e),
      )
    )
      return fail("Complete this sensitive action yourself.");
    e.click();
  } else return fail("Unsupported action. Take over in Chrome.");
  await new Promise((r) => setTimeout(r, 450));
  if (a.kind === "fill")
    return e.isConnected && e.value === a.value
      ? "Field verified."
      : "Field outcome unknown.";
  if (a.kind === "select")
    return e.isConnected && e.selectedOptions[0]?.text === a.value
      ? "Selection verified."
      : "Selection outcome unknown.";
  return location.href !== url ||
    entry.state !== state() ||
    !e.isConnected ||
    JSON.stringify(actionInfo(e)) !== entry.refs.get(a.id).info
    ? "Page changed. Check the outcome."
    : "No visible change. Check before retrying.";
}
