// Injected in the isolated world. Page controls can only pause or cancel.
export function activity(op, { id, text }) {
  const old = globalThis.__teaActivity;
  if (op === "clear" && old?.id !== id) return true;
  old?.host.remove();
  clearTimeout(old?.timeout);
  if (op === "clear") {
    delete globalThis.__teaActivity;
    return true;
  }
  const host = document.createElement("aside");
  host.style.cssText =
    "all:initial!important;position:fixed!important;z-index:2147483647!important;bottom:16px!important;right:16px!important";
  const root = host.attachShadow({ mode: "open" });
  const box = document.createElement("div");
  box.style.cssText =
    "background:#164f42;color:white;border-radius:16px;padding:10px 14px;font:600 13px system-ui;display:flex;gap:8px;align-items:center;box-shadow:0 3px 16px #0003;max-width:85vw;flex-wrap:wrap";
  box.textContent = "Tea · " + text;
  const state = (globalThis.__teaActivity = { host, id, paused: false });
  for (const name of ["Pause", "Take over"]) {
    const b = document.createElement("button");
    b.textContent = name;
    b.style.cssText =
      "font:inherit;padding:6px 10px;color:#164f42;background:white;border:none;border-radius:8px;cursor:pointer";
    b.onclick = (e) => {
      if (!e.isTrusted) return;
      state.paused = true;
      host.remove();
      chrome.runtime
        .sendMessage({ type: "tea-control", id, name })
        .catch(() => {});
    };
    box.append(b);
  }
  root.append(box);
  document.documentElement.append(host);
  state.timeout = setTimeout(() => {
    state.paused = true;
    host.remove();
  }, 120000);
  return true;
}

// Opt-in, temporary main-world instrumentation. Never serialize objects or request data.
export function observe(op, _, urlAtReview) {
  if (op !== "stop" && urlAtReview && location.origin !== urlAtReview)
    return { error: "Page changed. Review again." };
  const key = Symbol.for("tea.diagnostic.monitor");
  if (op === "read")
    return typeof window[key]?.read === "function" ? window[key].read() : [];
  window[key]?.stop?.();
  if (op === "stop") {
    delete window[key];
    return true;
  }
  const entries = [];
  const push = (kind, detail) => {
    if (!controller.signal.aborted && entries.length < 40)
      entries.push({ kind, detail, time: new Date().toISOString() });
  };
  const original = console.error,
    fetcher = window.fetch,
    send = XMLHttpRequest.prototype.send;
  const controller = new AbortController();
  const log = function (...args) {
    const s = typeof args[0] === "string" ? args[0] : "[non-text error]";
    const clean =
      /\b(authorization|cookie|bearer|password|secret|api[_-]?key|access[_-]?token|token|session|otp)\b/i.test(
        s,
      )
        ? "[sensitive error omitted]"
        : s
            .replace(/https?:\/\/\S+/gi, "[URL]")
            .replace(/\S+@\S+/g, "[email]")
            .replace(/[\w-]{28,}/g, "[identifier]");
    push("console.error", clean.slice(0, 240));
    return original.apply(this, args);
  };
  const network = function (...args) {
    const result = fetcher.apply(this, args);
    result.then(
      (r) => {
        if (!r.ok) push("fetch", r.status);
      },
      () => push("fetch", "failed"),
    );
    return result;
  };
  const xhr = function (...args) {
    this.addEventListener(
      "loadend",
      () => {
        if (!this.status || this.status >= 400)
          push("XHR", this.status || "failed");
      },
      { once: true, signal: controller.signal },
    );
    return send.apply(this, args);
  };
  const stop = () => {
    controller.abort();
    if (console.error === log) console.error = original;
    if (window.fetch === network) window.fetch = fetcher;
    if (XMLHttpRequest.prototype.send === xhr)
      XMLHttpRequest.prototype.send = send;
  };
  window[key] = { read: () => entries, stop };
  setTimeout(stop, 60000);
  console.error = log;
  window.fetch = network;
  XMLHttpRequest.prototype.send = xhr;
  return true;
}
export function verifyElement(op, { selector, expected }, urlAtReview) {
  if (urlAtReview && location.href !== urlAtReview)
    return { error: "Page changed. Review again." };
  const matches = document.querySelectorAll(selector);
  if (matches.length !== 1)
    return { error: "Could not identify the same element. Pick it again." };
  const node = matches[0];
  if (
    node.closest(
      "input,textarea,select,[contenteditable],[hidden],[aria-hidden=true]",
    ) ||
    !node.getClientRects().length
  )
    return { error: "The element is no longer visible." };
  const text = node.innerText.slice(0, 4000);
  return {
    matches: text.includes(expected),
    text,
    width: Math.round(node.getBoundingClientRect().width),
    height: Math.round(node.getBoundingClientRect().height),
  };
}
