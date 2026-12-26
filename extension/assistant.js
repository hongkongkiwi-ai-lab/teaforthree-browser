export function appRows(tools, gateway) {
  const servers = new Map();
  for (const s of tools?.mcpServers || [])
    servers.set(s.name, {
      name: s.name,
      summary: s.summary,
      enabled: s.enabled,
    });
  for (const g of gateway?.servers || []) {
    const row = servers.get(g.name) ?? { name: g.name, summary: g.summary };
    row.auth =
      g.unavailable || (!gateway.enabled ? "Gateway disabled" : g.signIn);
    servers.set(g.name, row);
  }
  return [...servers.values()].map((row) => ({
    ...row,
    status: [
      row.enabled === undefined
        ? "Thread access unknown"
        : row.enabled
          ? "Enabled"
          : "Disabled",
      {
        "signed-in": "Signed in",
        "signed-out": "Sign in in T3",
        "no-sign-in": "No login required",
        unreachable: "Unreachable",
        "turned-off": "Turned off",
        "labs-off": "Labs disabled",
        "insecure-address": "Address blocked",
        "runs-locally": "Runs locally",
      }[row.auth] ||
        row.auth ||
        "Login status unknown",
    ].join(" · "),
  }));
}
export function connectedRequest(s) {
  return /\b(?:emails?|e-mail|inbox|gmail|outlook|meetings?|calendar|slack|jira|notion|google drive|dropbox|salesforce|appointments?)\b/i.test(
    s,
  );
}
export function age(time, now = Date.now()) {
  if (!time) return "Capture time unknown";
  const m = Math.floor(Math.max(0, now - time) / 60000);
  return (
    "Captured " +
    (m < 1
      ? "just now"
      : m < 60
        ? m + "m ago"
        : m < 1440
          ? Math.floor(m / 60) + "h ago"
          : Math.floor(m / 1440) + "d ago")
  );
}
export const actions = {
  ask: "Ask Tea",
  explain: "Explain",
  read: "Read aloud",
  translate: "Translate",
  rewrite: "Rewrite",
  reply: "Draft reply",
};
export const instructions = {
  explain: "Explain the selected passage in plain language.",
  translate: "Translate the selection into ",
  rewrite: "Rewrite this selection clearly while preserving its meaning.",
  reply: "Draft a reply to the selected passage. Do not send anything.",
};
export const normalize = (s) => s.replace(/\s+/g, " ").trim();
export async function digest(s) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(normalize(s)),
      ),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
