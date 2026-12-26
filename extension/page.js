import { allow } from "./rules.js";
// Runs in Chrome's isolated world. Keep every dependency inside the function.
export async function inspectPage(request) {
  if (
    (request.url && location.href !== request.url) ||
    !/^https?:$/.test(location.protocol)
  )
    throw Error("Choose a regular web page.");
  const editable =
    "input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox]";
  const hidden =
    "script,style,noscript,template,[hidden],[inert],[aria-hidden=true]";
  const normalize = (s) => s.replace(/\s+/g, " ").trim();
  const visible = (el) => {
    if (!el || el.closest(hidden)) return false;
    const r = el.getBoundingClientRect();
    if (
      !r.width ||
      !r.height ||
      r.right <= 0 ||
      r.bottom <= 0 ||
      r.left >= innerWidth ||
      r.top >= innerHeight
    )
      return false;
    for (let p = el; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (
        s.visibility !== "visible" ||
        s.opacity === "0" ||
        s.display === "none"
      )
        return false;
    }
    return true;
  };
  const sensitive = (el) =>
    (el.localName === "input" &&
      !["text", "search", "url", "email"].includes(el.type)) ||
    /pass(word|code)|one.time|credit|card|cvc|cvv|otp|secret|token|pin\b|security.code|authenticat/i.test(
      [
        el.name,
        el.id,
        el.autocomplete,
        el.placeholder,
        el.getAttribute("aria-label"),
        el.labels?.[0]?.innerText,
      ].join(" "),
    );
  const controls = () => {
    const list = [];
    for (const el of document.querySelectorAll(
      "button,a[href],input,textarea,[role=button],select",
    )) {
      if (
        !visible(el) ||
        el.matches(":disabled,[aria-disabled=true]") ||
        sensitive(el) ||
        el.parentElement?.closest(editable)
      )
        continue;
      const name = normalize(
        el.getAttribute("aria-label") ||
          el.labels?.[0]?.innerText ||
          el.placeholder ||
          el.title ||
          (el.matches(editable) ? "" : el.innerText) ||
          "",
      ).slice(0, 110);
      if (!name || el.querySelector(editable)) continue;
      const role = el.matches("input,textarea") ? "field" : el.localName;
      const info = { id: "E" + (list.length + 1), role, name };
      if (el.matches("a[href]")) {
        try {
          const dest = new URL(el.href);
          if (!/^https?:$/.test(dest.protocol)) continue;
          info.to = dest.origin + dest.pathname;
        } catch {
          continue;
        }
      }
      list.push({ el, info });
      if (list.length === 60) break;
    }
    return list;
  };
  // Compare locally. Never return field contents to the panel or provider.
  const context = () =>
    JSON.stringify([
      document.body.innerText,
      Array.from(document.querySelectorAll("input,textarea,select"), (e) => [
        e.name,
        e.type,
        e.checked,
        e.selectedIndex,
        sensitive(e) ? null : e.value,
      ]),
    ]);
  if (request.op === "act") {
    const saved = globalThis.__teaforthree?.get(request.key);
    if (request.kind !== "highlight" && saved?.context !== context())
      throw Error("Page details changed. Review again.");
    const previous = saved?.find((x) => x.info.id === request.id);
    const current = previous && controls().find((x) => x.el === previous.el);
    if (
      !current ||
      !previous ||
      current.el !== previous.el ||
      previous.signature !==
        JSON.stringify({ ...current.info, id: previous.info.id }) ||
      previous.href !== current.el.href ||
      previous.formAction !== current.el.form?.action ||
      previous.page !== location.href ||
      previous.value !== current.el.value
    )
      throw Error("Target changed. Attach the page again.");
    const el = current.el;
    if (request.kind === "highlight") {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      const animation = el.animate(
        [
          { outline: "4px solid #7354ee", outlineOffset: "4px" },
          { outline: "4px solid transparent", outlineOffset: "10px" },
        ],
        { duration: 3500 },
      );
      await animation.ready;
      return el.isConnected && animation.playState === "running"
        ? "Highlight started"
        : "Highlight unconfirmed";
    }
    globalThis.__teaforthree.delete(request.key);
    if (
      request.kind === "fill" &&
      current.info.role === "field" &&
      !el.readOnly &&
      !el.value &&
      !sensitive(el)
    ) {
      const proto =
        el.localName === "textarea"
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(
        el,
        request.value,
      );
      el.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 350));
      return el.isConnected && el.value === request.value
        ? "Verified the field contains the proposed text"
        : "Field changed or disappeared. Insertion unconfirmed";
    }
    if (
      request.kind === "click" &&
      current.info.role !== "field" &&
      el.localName !== "select"
    ) {
      if (
        el.localName === "a" &&
        (!current.info.to || el.hasAttribute("download"))
      )
        throw Error("Unsupported link.");
      const before = location.href;
      const state = () =>
        JSON.stringify([
          el.innerText,
          el.disabled,
          el.getAttribute("aria-expanded"),
          el.getAttribute("aria-pressed"),
          el.getAttribute("aria-checked"),
        ]);
      const initial = state();
      el.click();
      await new Promise((resolve) => setTimeout(resolve, 450));
      const change =
        location.href !== before
          ? "URL changed"
          : !el.isConnected
            ? "Control disappeared"
            : state() !== initial
              ? "Control changed"
              : "No control change detected";
      return "Click dispatched. " + change + ". Verify the outcome on the page";
    }
    throw Error("Unsupported action or field already contains text.");
  }
  let limited = false;
  let text = "",
    selection = false;
  const range = window.getSelection();
  if (range?.rangeCount && !range.isCollapsed) {
    const r = range.getRangeAt(0);
    const ancestor = r.commonAncestorContainer;
    const container =
      ancestor.nodeType === 1 ? ancestor : ancestor.parentElement;
    if (
      !visible(container) ||
      container.closest(editable) ||
      document.activeElement?.matches(editable) ||
      [...container.querySelectorAll(editable + "," + hidden)].some((el) =>
        r.intersectsNode(el),
      )
    )
      throw Error("Select plain page text outside editable or hidden areas.");
    const walk = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());)
      if (r.intersectsNode(n) && n.data.trim() && !visible(n.parentElement))
        throw Error("Select visible text only.");
    text = normalize(r.toString());
    selection = !!text;
  }
  if (request.onlySelection && !selection)
    throw Error("Select plain page text first.");
  if (!selection) {
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    let n,
      steps = 0;
    while ((n = walker.nextNode()) && text.length < 16000 && ++steps <= 20000) {
      const p = n.parentElement,
        s = normalize(n.textContent);
      if (!s || p.closest(editable) || !visible(p)) continue;
      const r = new Range();
      r.selectNodeContents(n);
      const box = r.getBoundingClientRect();
      if (
        box.height &&
        box.width &&
        box.right > 0 &&
        box.left < innerWidth &&
        box.bottom > 0 &&
        box.top < innerHeight
      )
        text += s + "\n";
    }
    limited = !!n;
  }
  const entries = request.actions && !selection ? controls() : [];
  const map = (globalThis.__teaforthree ??= new Map());
  if (map.size > 6) map.delete(map.keys().next().value);
  map.set(
    request.key,
    entries.map(({ el, info }) => ({
      el,
      info,
      signature: JSON.stringify(info),
      page: location.href,
      formAction: el.form?.action,
      href: el.href,
      value: el.value,
    })),
  );
  if (entries.length) {
    const saved = map.get(request.key);
    saved.context = context();
    setTimeout(() => map.delete(request.key), 300000);
  }
  return {
    title: document.title.slice(0, 150),
    url: location.origin + location.pathname,
    text: text.trim().slice(0, 16000),
    truncated: limited || text.trim().length > 16000,
    selection,
    controls: entries.map((x) => x.info),
  };
}

export async function capture(tabId, actions, onlySelection = false) {
  const tab = await chrome.tabs.get(tabId);
  if (!tab.url) throw Error("Grant site permission first.");
  await allow(tab.url, actions);
  const key = crypto.randomUUID();
  const [frame] = await chrome.scripting.executeScript({
    target: { tabId },
    func: inspectPage,
    args: [{ key, actions, onlySelection, url: tab.url }],
  });
  if (!frame?.result)
    throw Error("Cannot read this page. Check the selection or site access.");
  return {
    ...frame.result,
    key,
    tabId,
    documentId: frame.documentId,
    time: Date.now(),
  };
}
export async function act(source, action) {
  await allow(source.url, true);
  if (Date.now() - source.time > 300000)
    throw Error("Page attachment expired. Attach again.");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id !== source.tabId)
    throw Error("Return to the attached tab before applying.");
  const [frame] = await chrome.scripting.executeScript({
    target: { tabId: source.tabId, documentIds: [source.documentId] },
    func: inspectPage,
    args: [{ op: "act", key: source.key, ...action }],
  });
  if (!frame?.result)
    throw Error("Action not confirmed. Check the target and attach again.");
  return frame.result;
}
