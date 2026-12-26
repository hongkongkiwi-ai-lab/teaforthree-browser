import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { speechBody, segments } from "../extension/voice-api.js";
import {
  DEFAULT_LIVE_SETTINGS,
  mergeLiveSettings,
  vadThresholds,
  formatLivePrompt,
  speechText,
  splitSentences,
  nextSpeakableChunks,
  createPcmRingBuffer,
  concatFloat32,
  createLiveSpeaker,
  createLiveSession,
} from "../extension/voice-live.js";

test("T3 voice packets carry a PCM16 flag, settings and clipped mono samples", () => {
  const body = Buffer.from(speechBody([-2, 0, 1, 2], "zh", true));
  const n = body.readUInt32LE(0) & ~0x80000000;
  const options = JSON.parse(body.subarray(4, 4 + n));
  assert.equal(options.speechLanguage, "zh");
  assert.equal(options.speechTranslateToEnglish, true);
  assert.equal(Boolean(body.readUInt32LE(0) & 0x80000000), true);
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => body.readInt16LE(4 + n + i * 2)),
    [-32768, 0, 32767, 32767],
  );
  assert.ok(segments("word ".repeat(900)).every((x) => x.length <= 210));
});

test("Live Voice settings default to disabled and sanitize invalid values", () => {
  assert.equal(DEFAULT_LIVE_SETTINGS.enabled, false);
  assert.equal(DEFAULT_LIVE_SETTINGS.bargeIn, true);
  assert.equal(DEFAULT_LIVE_SETTINGS.concise, true);
  assert.equal(DEFAULT_LIVE_SETTINGS.skipCodeBlocks, true);
  assert.equal(DEFAULT_LIVE_SETTINGS.vadSensitivity, "balanced");

  const clean = mergeLiveSettings({
    enabled: 1,
    bargeIn: false,
    concise: false,
    skipCodeBlocks: false,
    vadSensitivity: "invalid",
  });
  assert.equal(clean.enabled, true);
  assert.equal(clean.bargeIn, false);
  assert.equal(clean.concise, false);
  assert.equal(clean.skipCodeBlocks, false);
  assert.equal(clean.vadSensitivity, "balanced");

  const sens = vadThresholds("sensitive");
  const bal = vadThresholds("balanced");
  const strict = vadThresholds("strict");
  assert.ok(sens.minSpeech < bal.minSpeech && bal.minSpeech < strict.minSpeech);

  assert.equal(formatLivePrompt("Hello", { concise: false }), "Hello");
  assert.match(formatLivePrompt("Hello", { concise: true }), /Voice mode:/);
});

test("speechText, splitSentences, and nextSpeakableChunks stream complete sentences", () => {
  const md = "# Title\n\nCheck [docs](https://example.com) and `code`.\n\n```js\nconst x = 1;\n```\n\nDone!";
  const stripped = speechText(md, { skipCodeBlocks: true });
  assert.match(stripped, /Title/);
  assert.match(stripped, /Code block omitted\./);
  assert.doesNotMatch(stripped, /const x = 1/);
  assert.doesNotMatch(stripped, /https:\/\//);

  const step1 = nextSpeakableChunks("First sentence. Second in progress", 0, {
    streaming: true,
  });
  assert.deepEqual(step1.chunks, ["First sentence."]);
  assert.equal(step1.nextCount, 1);

  const step2 = nextSpeakableChunks(
    "First sentence. Second is done! Third still",
    step1.nextCount,
    { streaming: true },
  );
  assert.deepEqual(step2.chunks, ["Second is done!"]);
  assert.equal(step2.nextCount, 2);

  const step3 = nextSpeakableChunks(
    "First sentence. Second is done! Third still",
    step2.nextCount,
    { streaming: false },
  );
  assert.deepEqual(step3.chunks, ["Third still"]);
  assert.equal(step3.nextCount, 3);
  assert.equal(splitSentences("One. Two! Three?").length, 3);
});

test("createPcmRingBuffer retains only the most recent N samples", () => {
  const ring = createPcmRingBuffer(6);
  ring.push(new Float32Array([1, 2, 3, 4]));
  ring.push(new Float32Array([5, 6, 7, 8]));
  assert.equal(ring.sampleCount(), 6);
  const merged = concatFloat32(ring.snapshot());
  assert.deepEqual(Array.from(merged), [3, 4, 5, 6, 7, 8]);
  ring.clear();
  assert.equal(ring.sampleCount(), 0);
});

test("createLiveSpeaker uses T3 local Kokoro synthesis and falls back to system speech", async () => {
  let streamCalls = 0;
  let audioCalls = 0;
  let failSynthesis = false;
  const server = createServer((req, res) => {
    if (req.url === "/api/voice/synthesis/local/stream" && req.method === "POST") {
      streamCalls++;
      if (failSynthesis) {
        res.writeHead(503);
        return res.end("unavailable");
      }
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ token: "tok-1" }));
    }
    if (req.url === "/api/voice/synthesis/audio?token=tok-1") {
      audioCalls++;
      res.writeHead(200, { "content-type": "audio/wav" });
      return res.end(Buffer.from("RIFF"));
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const account = {
    origin: `http://127.0.0.1:${port}`,
    access: "test-token",
    expires: Date.now() + 60000,
  };

  const origAudio = globalThis.Audio;
  const origSynth = globalThis.speechSynthesis;
  const origUtter = globalThis.SpeechSynthesisUtterance;
  const origCreateUrl = URL.createObjectURL;
  const origRevokeUrl = URL.revokeObjectURL;
  let audioPlayed = 0;
  const systemSpoken = [];

  try {
    URL.createObjectURL = () => "blob:t3-audio";
    URL.revokeObjectURL = () => {};
    globalThis.Audio = class {
      play() {
        audioPlayed++;
        queueMicrotask(() => this.onended?.());
        return Promise.resolve();
      }
      pause() {}
    };
    globalThis.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text;
      }
    };
    globalThis.speechSynthesis = {
      getVoices: () => [],
      speak(u) {
        systemSpoken.push(u.text);
        queueMicrotask(() => u.onend?.());
      },
      cancel() {},
    };

    const speaker = createLiveSpeaker({ account: () => account });
    await new Promise((resolve) =>
      speaker.enqueue(["Hello from T3."], { onIdle: resolve }),
    );
    assert.equal(streamCalls, 1);
    assert.equal(audioCalls, 1);
    assert.equal(audioPlayed, 1);
    assert.deepEqual(systemSpoken, []);

    failSynthesis = true;
    await new Promise((resolve) =>
      speaker.enqueue(["Fallback works."], { onIdle: resolve }),
    );
    assert.equal(streamCalls, 2);
    assert.deepEqual(systemSpoken, ["Fallback works."]);
  } finally {
    globalThis.Audio = origAudio;
    globalThis.speechSynthesis = origSynth;
    globalThis.SpeechSynthesisUtterance = origUtter;
    URL.createObjectURL = origCreateUrl;
    URL.revokeObjectURL = origRevokeUrl;
    await new Promise((resolve) => server.close(resolve));
  }
});

test("createLiveSession handles VAD turn, streaming reply, waiting state, and barge-in", async () => {
  let transcribeCalls = 0;
  const server = createServer(async (req, res) => {
    if (req.url === "/api/voice/status") {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(
        JSON.stringify({
          state: "ready",
          supportsStreaming: false,
          supportsStreamPcm16: false,
        }),
      );
    }
    if (req.url === "/api/voice/transcribe" && req.method === "POST") {
      transcribeCalls++;
      for await (const _ of req) {
        // drain
      }
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ text: "Summarize my tabs" }));
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const account = {
    origin: `http://127.0.0.1:${port}`,
    access: "test-token",
    expires: Date.now() + 60000,
  };

  const origNav = globalThis.navigator;
  const origAudioCtx = globalThis.AudioContext;
  const origWorkletNode = globalThis.AudioWorkletNode;
  try {
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        mediaDevices: {
          async getUserMedia() {
            return { getTracks: () => [{ stop() {} }] };
          },
        },
      },
    });
    globalThis.AudioContext = class {
      constructor() {
        this.sampleRate = 16000;
        this.audioWorklet = { addModule: async () => {} };
      }
      resume() {
        return Promise.resolve();
      }
      createMediaStreamSource() {
        return { connect() {} };
      }
      close() {
        return Promise.resolve();
      }
    };
    globalThis.AudioWorkletNode = class {
      constructor() {
        this.port = { onmessage: null };
      }
      disconnect() {}
    };

    const spoken = [];
    let pendingOnIdle = null;
    const mockSpeaker = {
      enqueue(chunks, opts = {}) {
        spoken.push(...chunks);
        if (opts.onIdle) pendingOnIdle = opts.onIdle;
      },
      stop() {
        pendingOnIdle = null;
      },
      isSpeaking: () => !!pendingOnIdle,
    };

    const utterances = [];
    let interrupts = 0;
    const session = createLiveSession({
      account: () => account,
      settings: { ...DEFAULT_LIVE_SETTINGS, enabled: true },
      speaker: mockSpeaker,
      async onUtterance(text) {
        utterances.push(text);
        return true;
      },
      async onInterrupt() {
        interrupts++;
      },
    });

    await session.start();
    assert.equal(session.getState(), "listening");

    const loud = new Float32Array(2048).fill(0.4);
    const quiet = new Float32Array(128).fill(0);
    session.handleFrame(loud);
    session.handleFrame(loud);
    session.handleFrame(loud);
    for (let i = 0; i < 130; i++) session.handleFrame(quiet);
    await new Promise((r) => setTimeout(r, 80));

    assert.equal(transcribeCalls, 1);
    assert.deepEqual(utterances, ["Summarize my tabs"]);
    assert.equal(session.getState(), "thinking");

    session.onAssistantUpdate({
      runId: "run-1",
      activeRun: true,
      waiting: true,
    });
    assert.equal(session.getState(), "waiting");
    assert.equal(spoken.at(-1), "Waiting for your input in the panel.");

    session.onAssistantUpdate({
      runId: "run-1",
      messageId: "msg-1",
      text: "First reply sentence.",
      streaming: true,
      activeRun: true,
      waiting: false,
    });
    assert.equal(session.getState(), "speaking");
    assert.equal(spoken.at(-1), "First reply sentence.");

    for (let i = 0; i < 5; i++) session.handleFrame(loud);
    assert.equal(interrupts, 1);
    assert.equal(session.getState(), "listening");

    session.stop();
    assert.equal(session.getState(), "idle");
  } finally {
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: origNav,
    });
    globalThis.AudioContext = origAudioCtx;
    globalThis.AudioWorkletNode = origWorkletNode;
    await new Promise((resolve) => server.close(resolve));
  }
});
