import { parsePair } from "./t3.js";

export const CONNECTION_STATES = Object.freeze({
  DISCONNECTED: "disconnected",
  CONNECTING: "connecting",
  CONNECTED: "connected",
  NO_PROJECTS: "no_projects",
  OFFLINE: "offline",
  AUTH_EXPIRED: "auth_expired",
});

export function classifyConnectionError(err) {
  if (!err) return null;
  const code = err.code || "";
  const msg = String(err.message || err || "");
  if (
    code === "AUTH_EXPIRED" ||
    /pairing expired|access denied|unauthorized|http 401|http 403/i.test(msg)
  ) {
    return {
      state: CONNECTION_STATES.AUTH_EXPIRED,
      title: "T3 session expired or revoked",
      detail:
        "Your pairing token is no longer accepted by T3. Run t3 pair and reconnect with a fresh link.",
      canRetry: false,
      canRepair: true,
    };
  }
  if (
    code === "PROTOCOL_MISMATCH" ||
    /orchestration protocol 2/i.test(msg)
  ) {
    return {
      state: CONNECTION_STATES.OFFLINE,
      title: "Incompatible T3 version",
      detail: msg,
      canRetry: false,
      canRepair: true,
    };
  }
  if (
    code === "NO_PROJECTS" ||
    /add a project in t3 code/i.test(msg)
  ) {
    return {
      state: CONNECTION_STATES.NO_PROJECTS,
      title: "No projects in T3 Code yet",
      detail:
        "Open or create a project in T3 Code, then click Refresh to start chatting.",
      canRetry: true,
      canRepair: false,
    };
  }
  if (
    code === "OFFLINE" ||
    /cannot reach local t3|could not open t3 websocket|delivery uncertain|t3 returned http 50[234]|failed to fetch|networkerror/i.test(
      msg,
    )
  ) {
    return {
      state: CONNECTION_STATES.OFFLINE,
      title: "Cannot reach local T3",
      detail:
        "Check that T3 Code is running on this computer, then retry. If T3 restarted on a different port, reconnect with a fresh pairing link.",
      canRetry: true,
      canRepair: true,
    };
  }
  return null;
}

export function validatePairInput(raw) {
  const value = String(raw || "");
  if (!value.trim()) {
    return { valid: false, empty: true, tone: "idle", text: "" };
  }
  try {
    const { origin } = parsePair(value);
    return {
      valid: true,
      empty: false,
      tone: "ok",
      origin,
      text: "Valid local pairing link (" + origin + ") — ready to connect.",
    };
  } catch (e) {
    return {
      valid: false,
      empty: false,
      tone: "warn",
      text: e.message || "Paste a valid local T3 pairing URL.",
    };
  }
}

export function formatExpiry(expires, now = Date.now()) {
  if (!Number.isFinite(expires)) return "Unknown expiry";
  const diff = expires - now;
  if (diff <= 0) return "Expired";
  const mins = Math.max(1, Math.round(diff / 60000));
  if (mins < 60) return "Expires in " + mins + "m";
  const hours = Math.round(diff / 3600000);
  if (hours < 48) return "Expires in " + hours + "h";
  const days = Math.round(diff / 86400000);
  return "Expires in " + days + "d";
}

export function connectionBadge(state, session, now = Date.now()) {
  const name = session?.name || session?.label || "T3";
  const origin = session?.origin || "local T3";
  switch (state) {
    case CONNECTION_STATES.CONNECTING:
      return {
        label: "Connecting…",
        tone: "warn",
        title: "Connecting to " + origin + "…",
      };
    case CONNECTION_STATES.CONNECTED:
      return {
        label: "Connected",
        tone: "ok",
        title:
          name +
          " · " +
          origin +
          (session?.expires ? " · " + formatExpiry(session.expires, now) : ""),
      };
    case CONNECTION_STATES.NO_PROJECTS:
      return {
        label: "No projects",
        tone: "warn",
        title: name + " (" + origin + ") has no active projects yet.",
      };
    case CONNECTION_STATES.OFFLINE:
      return {
        label: "Offline",
        tone: "warn",
        title: "Cannot reach " + origin + ". Click to retry or reconnect.",
      };
    case CONNECTION_STATES.AUTH_EXPIRED:
      return {
        label: "Expired",
        tone: "err",
        title: "Pairing session for " + name + " expired or was revoked.",
      };
    default:
      return {
        label: "Not connected",
        tone: "idle",
        title: "Connect to a local T3 Code server to chat and run workflows.",
      };
  }
}
