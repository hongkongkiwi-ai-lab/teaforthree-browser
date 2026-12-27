export function parsePair(input) {
  const output = input.match(/(?:^|\n)\s*Pairing URL:\s*(\S+)/i);
  let url;
  try {
    url = new URL(output?.[1] || input.trim());
  } catch {
    throw Error("Paste the Pairing URL or the output from t3 pair.");
  }
  if (url.protocol === "t3code:")
    url = new URL(
      url.searchParams.get("url") || url.searchParams.get("pairingUrl"),
    );
  // t3 pair can advertise this computer's LAN address. Only contact loopback.
  if (/^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)) {
    const [a, b] = url.hostname.split(".").map(Number);
    if (
      a === 10 ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31)
    )
      url.hostname = "127.0.0.1";
  }
  if (
    url.protocol !== "http:" ||
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.pathname !== "/pair"
  )
    throw Error("Use a local T3 pairing URL from this computer.");
  const token = new URLSearchParams(url.hash.slice(1)).get("token");
  if (!token) throw Error("Paste the entire pairing URL including #token=…");
  return { origin: url.origin, token };
}
async function request(origin, path, token, body) {
  const headers = { "x-t3-orchestration-protocol": "2" };
  if (token) headers.authorization = "Bearer " + token;
  let r;
  try {
    r = await fetch(origin + path, {
      headers,
      body,
      method: body === undefined ? "GET" : "POST",
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    const err = Error(
      "Cannot reach local T3. Check that T3 Code is running and the port is correct.",
    );
    err.code = "OFFLINE";
    throw err;
  }
  if (!r.ok) {
    const err = Error(
      r.status === 401 || r.status === 403
        ? "Pairing expired or access denied. Create a fresh link."
        : "T3 returned HTTP " +
            r.status +
            " for " +
            path.split("/").slice(0, 4).join("/"),
    );
    err.status = r.status;
    err.code =
      r.status === 401 || r.status === 403
        ? "AUTH_EXPIRED"
        : r.status >= 500
          ? "OFFLINE"
          : "HTTP_ERROR";
    throw err;
  }
  return r.json();
}
export async function pair(input) {
  const { origin, token } = parsePair(input);
  const info = await request(origin, "/.well-known/t3/environment");
  if (info.orchestrationProtocolVersion !== 2) {
    const err = Error("This extension requires T3 orchestration protocol 2.");
    err.code = "PROTOCOL_MISMATCH";
    throw err;
  }
  const scope = "orchestration:read orchestration:operate";
  const data = await request(
    origin,
    "/oauth/token",
    null,
    new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
      subject_token: token,
      subject_token_type:
        "urn:t3:params:oauth:token-type:environment-bootstrap",
      requested_token_type: "urn:ietf:params:oauth:token-type:access_token",
      scope,
      client_label: "Tea for Three for Chrome",
      client_device_type: "desktop",
    }),
  );
  if (
    data.token_type !== "Bearer" ||
    !data.access_token ||
    data.scope.split(" ").sort().join(" ") !== scope.split(" ").sort().join(" ")
  )
    throw Error("T3 did not grant the expected thread permissions.");
  return {
    origin,
    access: data.access_token,
    environment: info.environmentId,
    label: info.label,
    version: info.serverVersion,
    expires: Date.now() + data.expires_in * 1000,
  };
}
export const uuid = () => crypto.randomUUID();
export function createThread(projectId, modelSelection, title) {
  return {
    type: "thread.create",
    commandId: uuid(),
    threadId: uuid(),
    projectId,
    title: title.slice(0, 90),
    modelSelection,
    runtimeMode: "approval-required",
    interactionMode: "default",
    branch: null,
    worktreePath: null,
    createdBy: "user",
    creationSource: "web",
  };
}
export function message(threadId, text, attachments = []) {
  return {
    type: "message.dispatch",
    threadId,
    text,
    attachments,
    commandId: uuid(),
    messageId: uuid(),
    createdBy: "user",
    creationSource: "web",
    dispatchMode: { type: "start_immediately" },
  };
}
export function client(session) {
  const { origin, access } = session;
  const get = (path, body) => request(origin, path, access, body);
  async function socketUrl() {
    const { ticket } = await get("/api/auth/websocket-ticket", null);
    const url = new URL("/ws", origin);
    url.protocol = "ws:";
    url.searchParams.set("orchestrationProtocol", "2");
    url.searchParams.set("wsTicket", ticket);
    return url;
  }
  function subscribe(threadId, receive) {
    let stopped = false,
      ws;
    const stop = () => {
      stopped = true;
      ws?.close();
    };
    socketUrl()
      .then((url) => {
        if (stopped) return;
        ws = new WebSocket(url);
        ws.onopen = () =>
          ws.send(
            JSON.stringify({
              _tag: "Request",
              id: "1",
              tag: "orchestration.subscribeThread",
              payload: {
                threadId,
                acceptBoundedSnapshot: true,
                acceptTextDeltas: true,
              },
              headers: [],
            }),
          );
        ws.onmessage = ({ data }) => {
          try {
            const f = JSON.parse(data);
            if (f._tag === "Ping") {
              ws.send(JSON.stringify({ _tag: "Pong" }));
              return;
            }
            if (f._tag === "Chunk" && f.requestId === "1") {
              for (const value of f.values) if (!stopped) receive(value);
              ws.send(JSON.stringify({ _tag: "Ack", requestId: "1" }));
            } else if (f._tag === "Exit") stop();
          } catch {
            stop();
          }
        };
      })
      .catch(stop);
    return stop;
  }
  async function rpc(tag, command) {
    const url = await socketUrl();
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url);
      let sent = false,
        done = false;
      const finish = (error, value) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        socket.close();
        if (error) reject(Error(error));
        else resolve(value);
      };
      const lost = () =>
        finish(
          sent
            ? "Delivery uncertain. Refresh the thread before sending again."
            : "Could not open T3 WebSocket.",
        );
      const timer = setTimeout(lost, 18000);
      socket.onopen = () => {
        socket.send(
          JSON.stringify({
            _tag: "Request",
            id: "1",
            tag,
            payload: command,
            headers: [],
          }),
        );
        sent = true;
      };
      socket.onmessage = ({ data }) => {
        try {
          const frame = JSON.parse(data);
          if (frame._tag === "Ping") {
            socket.send(JSON.stringify({ _tag: "Pong" }));
            return;
          }
          if (frame._tag !== "Exit" || frame.requestId !== "1") return;
          const { exit } = frame;
          if (exit._tag === "Success") finish(null, exit.value);
          else
            finish(
              exit.cause?.[0]?.error?.message ||
                "Command rejected. Check the model and T3 version.",
            );
        } catch {
          lost();
        }
      };
      socket.onerror = socket.onclose = lost;
    });
  }
  async function upload(blob) {
    const info = {
      type: "image",
      mimeType: "image/png",
      name: "Tea for Three.png",
      sizeBytes: blob.size,
    };
    const { attachmentId, relativeUrl } = await rpc(
      "attachments.createUploadUrl",
      info,
    );
    if (!/^\/api\/attachments\/upload\/[\w-]+\.[\w-]+$/.test(relativeUrl))
      throw Error("Invalid T3 upload route.");
    const response = await fetch(origin + relativeUrl, {
      method: "POST",
      body: blob,
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw Error("Image upload failed. Try a smaller image.");
    return { ...info, id: attachmentId };
  }
  return {
    subscribe,
    tools: (projectId, threadId) =>
      rpc("tools.list", threadId ? { threadId } : { projectId }),
    gateways: (projectId) => rpc("mcpGateway.servers", { projectId }),
    dispatch: (cmd) => rpc("orchestration.dispatchCommand", cmd),
    upload,
    shell: () => get("/api/orchestration/shell"),
    thread: async (id) =>
      (
        await get(
          "/api/orchestration/threads/" + encodeURIComponent(id) + "/bounded",
        )
      ).projection,
  };
}
