// Restrict rich edits to a single text node, retaining all surrounding markup.
export function editSelection(op, { key, url, replacement }) {
  const fail = (error) => ({ error });
  if (location.href !== url) return fail("Page changed.");
  const allowed = (e) =>
    e?.isConnected &&
    e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
    !e.closest("[hidden],[inert],[aria-hidden=true]") &&
    !/password|token|secret|otp|pin\b|credit|card|auth|payment|security|one.time/i.test(
      [
        e.name,
        e.id,
        e.autocomplete,
        e.placeholder,
        e.ariaLabel,
        e.labels?.[0]?.innerText,
      ].join(" "),
    );
  if (op === "select") {
    const selection = getSelection(),
      range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const input = [
      ...document.querySelectorAll(
        "textarea,input[type=text],input:not([type]),input[type=search]",
      ),
    ].filter(
      (e) =>
        allowed(e) &&
        !e.readOnly &&
        !e.disabled &&
        e.selectionStart !== e.selectionEnd,
    );
    const rich =
      range &&
      !range.collapsed &&
      range.startContainer === range.endContainer &&
      range.startContainer.nodeType === 3 &&
      range.startContainer.parentElement?.isContentEditable;
    if (input.length + Number(!!rich) !== 1)
      return fail(
        "Select one passage inside a text field or one rich-text paragraph.",
      );
    const node = rich ? range.startContainer : input[0];
    const parent = rich ? node.parentElement : node;
    if (!allowed(parent)) return fail("Choose a non-sensitive field.");
    const start = rich ? range.startOffset : node.selectionStart,
      end = rich ? range.endOffset : node.selectionEnd;
    const before = rich ? node.data : node.value;
    if (end - start > 5000 || !before.slice(start, end).trim())
      return fail("Choose up to 5,000 characters.");
    globalThis.__teaEdit = {
      node,
      parent,
      key,
      rich,
      before,
      start,
      end,
      until: Date.now() + 300000,
    };
    return { selection: before.slice(start, end) };
  }
  const s = globalThis.__teaEdit;
  if (
    !s ||
    s.key !== key ||
    Date.now() > s.until ||
    !allowed(s.parent) ||
    !s.node.isConnected ||
    (s.rich &&
      (!s.parent.isContentEditable || s.node.parentElement !== s.parent)) ||
    (!s.rich &&
      (s.node.readOnly ||
        s.node.disabled ||
        !s.node.matches(
          "textarea,input[type=text],input:not([type]),input[type=search]",
        )))
  )
    return fail("Target expired or changed.");
  const { node, parent, rich, start, end, before } = s;
  const read = () => (rich ? node.data : node.value);
  if (
    op === "undo"
      ? !s.after || read() !== s.after
      : s.after ||
        read() !== before ||
        !replacement ||
        replacement.length > 5000
  )
    return fail("Field changed. No replacement made.");
  const value =
    op === "undo"
      ? before
      : before.slice(0, start) + replacement + before.slice(end);
  if (rich) node.data = value;
  else
    Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(node),
      "value",
    ).set.call(node, value);
  parent.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      inputType: "insertReplacementText",
    }),
  );
  if (op === "undo") delete globalThis.__teaEdit;
  else s.after = value;
  return read() === value && node.isConnected
    ? "Text updated. Check the page."
    : "Result unconfirmed. Check the editor.";
}
