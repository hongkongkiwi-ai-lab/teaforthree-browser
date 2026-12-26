// Only the approved label and a bounded decimal may cross the scheduled-report boundary.
export function metrics(text) {
  const values = new Map();
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const match =
      /^([\p{L}][\p{L} .()_-]{0,44})\s*:\s*([$€£¥]?)\s*(-?\d{1,10}(?:\.\d{1,5})?)\s*(%|ms|kg|USD|EUR|HKD|GB|MB)?$/u.exec(
        line,
      );
    if (
      !match ||
      /password|otp|code|token|pin\b|account|phone|card|passkey|ssn|security|secret|verification|auth/i.test(
        match[1],
      )
    )
      continue;
    const [, label, unit, value, suffix = ""] = match;
    const key = label.trim() + ": " + unit + "#" + suffix;
    values.set(
      key,
      values.has(key)
        ? null
        : { key, label: label.trim(), unit, suffix, value },
    );
  }
  return [...values.values()].filter(Boolean);
}
export function changedMetrics(tabs, pages) {
  const changes = [];
  if (!tabs.length || tabs.length !== pages.length)
    throw Error("Tab set changed.");
  const next = tabs.map((tab, i) => {
    const page = pages[i];
    if (page.doc !== tab.doc || page.id !== tab.id || page.location !== tab.url)
      throw Error("Document changed.");
    const lines = metrics(page.text);
    if (!tab.metrics?.length) throw Error("Missing approved metric.");
    const updated = tab.metrics.map((old) => {
      const current = lines.find((x) => x.key === old.key);
      if (!current) throw Error("Metric missing or ambiguous.");
      if (current.value !== old.value)
        changes.push({
          source: i + 1,
          metric: old.label,
          unit: old.unit || old.suffix,
          from: old.value,
          to: current.value,
        });
      return current;
    });
    return { ...tab, metrics: updated };
  });
  return { changes, next };
}
