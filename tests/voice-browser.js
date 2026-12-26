import { launch } from "./live.js";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { once } from "node:events";
const wav = Buffer.alloc(32044);
wav.write("RIFF");
wav.writeUInt32LE(wav.length - 8, 4);
wav.write("WAVEfmt ", 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(16000, 24);
wav.writeUInt32LE(32000, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write("data", 36);
wav.writeUInt32LE(32000, 40);
let uploads = 0,
  requests = 0;
const server = createServer(async (req, res) => {
  const send = (v) => {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(v));
  };
  if (req.url === "/.well-known/t3/environment")
    return send({
      orchestrationProtocolVersion: 2,
      label: "Test",
      environmentId: "test",
      serverVersion: "test",
    });
  if (req.url === "/oauth/token")
    return send({
      token_type: "Bearer",
      access_token: "test",
      expires_in: 3600,
      scope: "orchestration:read orchestration:operate",
    });
  if (req.url === "/api/orchestration/shell")
    return send({
      projects: [
        {
          id: "p",
          title: "Test",
          defaultModelSelection: { instanceId: "codex", model: "fixture" },
        },
      ],
      threads: [],
    });
  if (req.url === "/api/voice/status")
    return send({
      state: "ready",
      supportsStreaming: true,
      supportsStreamPcm16: true,
    });
  if (req.url === "/api/auth/websocket-ticket/media")
    return send({ ticket: "fixture" });
  if (req.url === "/api/voice/transcribe") {
    const chunks = [];
    for await (const part of req) chunks.push(part);
    const b = Buffer.concat(chunks);
    assert.ok(b.length > 8000 && b.readUInt32LE() > 0x80000000);
    uploads++;
    return send({ text: "Find design jobs in London." });
  }
  if (req.url === "/api/voice/synthesis/local/stream")
    return send({ token: "fake" });
  if (req.url === "/api/voice/synthesis/audio?token=fake") {
    res.setHeader("content-type", "audio/wav");
    return res.end(wav);
  }
  if (req.url === "/api/auth/websocket-ticket") requests++;
  res.statusCode = 404;
  send({});
});
let disconnect = false,
  connections = 0;
const stream = new WebSocketServer({ server, path: "/ws/voice" });
stream.on("connection", (socket) => {
  connections++;
  let revision = 0;
  socket.on("message", (raw, binary) => {
    const emit = (value) => socket.send(JSON.stringify(value));
    if (binary) {
      assert.ok(raw.length <= 64000);
      if (disconnect) return socket.close();
      return emit({
        type: "update",
        revision: ++revision,
        text: "Find design jobs",
      });
    }
    const msg = JSON.parse(raw);
    if (msg.type === "start") return emit({ type: "ready" });
    assert.equal(msg.type, "finish");
    emit({ type: "finished", text: "Find design jobs in London." });
  });
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const { ctx, panel } = await launch({ fakeAudio: true });
try {
  panel.setDefaultTimeout(6000);
  await panel.fill(
    "#link",
    "http://127.0.0.1:" + server.address().port + "/pair#token=test",
  );
  await panel.click("#connect button");
  await panel.waitForSelector("#empty");
  await panel.click("#voiceOpen");
  await panel.click("#record");
  await panel.waitForSelector("#level:visible");
  const partial = () =>
    panel.waitForFunction(
      () => document.querySelector("#transcript").value === "Find design jobs",
    );
  await partial();
  await panel.click("#discard");
  assert.equal(await panel.inputValue("#transcript"), "");
  assert.equal(uploads, 0);
  await panel.click("#record");
  await partial();
  await panel.click("#record");
  await panel.waitForSelector("#voiceState:has-text('Review')");
  assert.equal(
    await panel.inputValue("#transcript"),
    "Find design jobs in London.",
  );
  assert.equal(uploads, 0);
  await panel.fill("#transcript", "");
  disconnect = true;
  await panel.click("#record");
  await panel.waitForSelector(
    "#voiceState:has-text('Transcribing after stop')",
  );
  await panel.click("#record");
  await panel.waitForSelector("#voiceState:has-text('Review')");
  assert.equal(
    await panel.inputValue("#transcript"),
    "Find design jobs in London.",
  );
  await panel.fill("#transcript", "Find jobs in Tokyo.");
  await panel.click("#useText");
  assert.equal(await panel.inputValue("#ask"), "Find jobs in Tokyo.");
  assert.equal(requests, 0);
  await panel.click("#voiceOpen");
  await panel.setInputFiles("#audioFile", {
    name: "test.wav",
    mimeType: "audio/wav",
    buffer: wav,
  });
  await panel.waitForSelector("#voiceState:has-text('Review')");
  assert.equal(uploads, 2);
  assert.equal(connections, 4);
  await panel.click("#speak");
  await panel.waitForSelector("#pauseSpeech:enabled");
  await panel.click("#pauseSpeech");
  assert.equal(await panel.innerText("#pauseSpeech"), "Resume");
  await panel.click("#stopSpeech");
  await panel.click("#voiceClose");
  await panel.selectOption("#route", "chat");
  await panel.click("#send");
  await panel.waitForSelector("#error");
  assert.equal(requests, 1);
  assert.equal(await panel.isVisible("dialog[open]"), false);

  // Live Voice mode: hidden by default, enabled via Voice settings, opens live bar, mutes/ends cleanly
  assert.equal(await panel.isVisible("#liveOpen"), false);
  assert.equal(await panel.isVisible("#liveBar"), false);
  await panel.click("#voiceOpen");
  await panel.locator("#voiceBox details summary").click();
  await panel.check("#liveEnabled");
  assert.equal(await panel.isVisible("#liveOptions"), true);
  await panel.click("#voiceClose");
  assert.equal(await panel.isVisible("#liveOpen"), true);
  await panel.click("#liveOpen");
  await panel.waitForSelector("#liveBar:not([hidden])");
  await panel.waitForSelector("#liveState:has-text('Listening')");
  await panel.click("#liveMute");
  await panel.waitForSelector("#liveState:has-text('Muted')");
  assert.equal(await panel.innerText("#liveMute"), "Unmute");
  await panel.click("#liveMute");
  await panel.waitForSelector("#liveState:has-text('Listening')");
  await panel.click("#liveEnd");
  assert.equal(await panel.isVisible("#liveBar"), false);
  await panel.click("#voiceOpen");
  await panel.uncheck("#liveEnabled");
  await panel.click("#voiceClose");
  assert.equal(await panel.isVisible("#liveOpen"), false);

  console.log(
    "Pass: simulated microphone, cancel, dictated text editing, audio import, muted playback, direct chat dispatch, and Live Voice mode.",
  );
} catch (e) {
  console.error(await panel.textContent("#voiceState"));
  throw e;
} finally {
  await ctx.close();
  server.closeAllConnections();
  server.close();
}
