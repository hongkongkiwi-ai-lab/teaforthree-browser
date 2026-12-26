// T3 protocol 2 speech upload. A little-endian options length with the PCM16 flag,
// UTF-8 JSON, then signed mono PCM at 16 kHz.
export function speechOptions(language = "auto", translate = false) {
  return {
    speechLanguage: language,
    speechTranslateToEnglish: translate,
    speechCustomWords: [],
    speechRemoveFillerWords: false,
    speechSilenceFiltering: true,
  };
}
export function speechBody(samples, language = "auto", translate = false) {
  const options = new TextEncoder().encode(
    JSON.stringify(speechOptions(language, translate)),
  );
  const body = new Uint8Array(4 + options.length + samples.length * 2),
    view = new DataView(body.buffer);
  view.setUint32(0, 0x80000000 + options.length, true);
  body.set(options, 4);
  samples.forEach((v, i) =>
    view.setInt16(
      4 + options.length + i * 2,
      Math.round(Math.min(1, Math.max(-1, v)) * (v < 0 ? 32768 : 32767)),
      true,
    ),
  );
  return body;
}
export async function voiceRequest(account, path, body, signal) {
  if (!account || account.expires <= Date.now())
    throw Error("Connect to T3 for voice input.");
  const r = await fetch(account.origin + "/api/voice/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      authorization: "Bearer " + account.access,
      "x-t3-orchestration-protocol": "2",
      ...(body
        ? {
            "content-type":
              typeof body === "string"
                ? "application/json"
                : "application/octet-stream",
          }
        : {}),
    },
    body,
    signal,
    credentials: "omit",
    cache: "no-store",
    redirect: "error",
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data)
    throw Error(
      "T3 voice: " +
        (data?.reason || data?.code || r.status) +
        ". Check Settings → Voice in T3.",
    );
  return data;
}

export function segments(text) {
  const chunks = [];
  for (const line of text.trim().split(/\n+|(?<=[.!?。？！])\s+/u)) {
    let rest = line.trim();
    while (rest.length > 210) {
      const i = rest.lastIndexOf(" ", 210);
      const end = i > 80 ? i : 200;
      chunks.push(rest.slice(0, end));
      rest = rest.slice(end).trim();
    }
    if (rest) chunks.push(rest);
  }
  return chunks;
}

// Keep the recording in memory until one authoritative final transcript arrives.
// On disconnect the caller can send the recording once to the same local server.
export function streamSpeech(account, options, signal, onPartial) {
  let socket,
    ready = false,
    waiting = false,
    closed = false,
    ending = false,
    endingSent = false,
    revision = -1,
    cursor = 0,
    buffer,
    length = 0,
    timer,
    resolve;
  const final = new Promise((done) => {
    resolve = done;
  });
  function close(text) {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
    socket?.close();
    resolve(text);
  }
  const abort = () => close(null);
  function timeout(ms) {
    clearTimeout(timer);
    timer = setTimeout(abort, ms);
  }
  function pump() {
    if (closed || waiting || !ready || endingSent) return;
    if (length > cursor && (ending || length - cursor >= 4800)) {
      const end = Math.min(cursor + 32000, length);
      const pcm = new Int16Array(end - cursor);
      for (let i = cursor; i < end; i++)
        pcm[i - cursor] = Math.round(
          Math.min(1, Math.max(-1, buffer[i])) *
            (buffer[i] < 0 ? 32768 : 32767),
        );
      cursor = end;
      waiting = true;
      socket.send(pcm);
      timeout(20000);
    } else if (ending) {
      endingSent = true;
      socket.send(JSON.stringify({ type: "finish" }));
      timeout(45000);
    }
  }
  async function connect() {
    timeout(9000);
    const response = await fetch(
      account.origin + "/api/auth/websocket-ticket/media",
      {
        method: "POST",
        headers: {
          authorization: "Bearer " + account.access,
          "x-t3-orchestration-protocol": "2",
        },
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]),
      },
    );
    if (!response.ok) return abort();
    const { ticket } = await response.json();
    if (!ticket || closed) return abort();
    const url = new URL("/ws/voice", account.origin);
    url.protocol = "ws:";
    url.searchParams.set("wsTicket", ticket);
    url.searchParams.set("orchestrationProtocol", "2");
    socket = new WebSocket(url);
    socket.onclose = socket.onerror = abort;
    socket.onopen = () => {
      if (!closed)
        socket.send(
          JSON.stringify({
            type: "start",
            audioEncoding: "pcm16",
            partialText: true,
            options,
          }),
        );
    };
    socket.onmessage = (event) => {
      if (closed) return;
      try {
        const msg = JSON.parse(event.data);
        clearTimeout(timer);
        if (msg.type === "ready" && !ready) ready = true;
        else if (msg.type === "update" && waiting) {
          waiting = false;
          if (msg.revision >= revision && typeof msg.text === "string") {
            revision = msg.revision;
            onPartial(msg.text);
          }
        } else if (
          msg.type === "finished" &&
          endingSent &&
          typeof msg.text === "string"
        )
          return close(msg.text);
        else return abort();
        pump();
      } catch {
        abort();
      }
    };
  }
  if (signal.aborted) abort();
  else {
    signal.addEventListener("abort", abort);
    connect().catch(abort);
  }
  return {
    feed(samples, count) {
      buffer = samples;
      length = count;
      pump();
    },
    finish() {
      ending = true;
      pump();
      return final;
    },
    get offline() {
      return closed;
    },
  };
}
