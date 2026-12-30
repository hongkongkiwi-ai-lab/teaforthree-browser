export const BUILTIN_SLASH = [
  {
    name: "summarize",
    args: "[focus]",
    description: "Summarize attached content with key points and citations",
    kind: "prompt",
    build: (rest) =>
      "Summarize the attached content clearly. Include key points, figures, dates, and open questions. Cite evidence with [n]." +
      (rest ? "\n\nFocus: " + rest : ""),
  },
  {
    name: "explain",
    args: "[focus]",
    description: "Explain attached content in plain language",
    kind: "prompt",
    build: (rest) =>
      "Explain the attached content in plain language. Define technical terms and highlight the main takeaways." +
      (rest ? "\n\nFocus: " + rest : ""),
  },
  {
    name: "translate",
    args: "[language]",
    description: "Translate attached content into a target language",
    kind: "prompt",
    build: (rest) =>
      "Translate the attached content into " +
      (rest || "English") +
      ". Preserve meaning, tone, and structure.",
  },
  {
    name: "extract",
    args: "[focus]",
    description: "Extract structured facts, dates, and numbers as a table",
    kind: "prompt",
    build: (rest) =>
      "Extract key facts, dates, figures, and links from the attached content as a clean Markdown table. Cite evidence with [n]." +
      (rest ? "\n\nFocus: " + rest : ""),
  },
  {
    name: "compare",
    args: "[goal]",
    description: "Open the multi-tab planner to compare tabs",
    kind: "plan",
    build: (rest) =>
      rest || "Compare these tabs and highlight the key differences.",
  },
  {
    name: "tasks",
    args: "",
    description: "Open Browser tasks",
    kind: "tasks",
  },
  {
    name: "skills",
    args: "",
    description: "Open saved Skills",
    kind: "skills",
  },
];

export function slugify(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function parseSlash(input, skills = []) {
  const text = String(input || "").trim();
  if (!text.startsWith("/")) return null;
  const match = text.match(/^\/([a-z0-9][a-z0-9_-]*)(?:\s+([\s\S]*))?$/i);
  if (!match) return { kind: "unknown", name: text.slice(1).split(/\s+/)[0] || "" };
  const cmd = match[1].toLowerCase();
  const rest = (match[2] || "").trim();
  const builtin = BUILTIN_SLASH.find((item) => item.name === cmd);
  if (builtin) {
    if (builtin.kind === "prompt")
      return { kind: "prompt", name: builtin.name, prompt: builtin.build(rest) };
    if (builtin.kind === "plan")
      return { kind: "plan", name: builtin.name, goal: builtin.build(rest) };
    return { kind: builtin.kind, name: builtin.name };
  }
  const skill = (skills || []).find((s) => slugify(s?.title) === cmd);
  if (skill) return { kind: "skill", name: cmd, skill, rest };
  return { kind: "unknown", name: cmd };
}
