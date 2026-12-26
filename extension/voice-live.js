import {
  streamSpeech,
  speechOptions,
  speechBody,
  voiceRequest,
} from "./voice-api.js";

export const LIVE_STORAGE_KEY = "voice:live";

export const DEFAULT_LIVE_SETTINGS = Object.freeze({
  enabled: false,
  bargeIn: true,
  concise: true,
  skipCodeBlocks: true,
  vadSensitivity: "balanced", // "sensitive" | "balanced" | "strict"
});

export function mergeLiveSettings(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const vadSensitivity = ["sensitive", "balanced", "strict"].includes(
    src.vadSensitivity,
  )
    ? src.vadSensitivity
    : DEFAULT_LIVE_SETTINGS.vadSensitivity;
  return {
    enabled: !!src.enabled,
    bargeIn:
      src.bargeIn === undefined
        ? DEFAULT_LIVE_SETTINGS.bargeIn
        : !!src.bargeIn,
    concise:
      src.concise === undefined
        ? DEFAULT_LIVE_SETTINGS.concise
        : !!src.concise,
    skipCodeBlocks:
      src.skipCodeBlocks === undefined
        ? DEFAULT_LIVE_SETTINGS.skipCodeBlocks
        : !!src.skipCodeBlocks,
    vadSensitivity,
  };
}

export function vadThresholds(sensitivity = "balanced") {
  if (sensitivity === "sensitive") {
    return {
      minSpeech: 0.02,
      speechDelta: 0.015,
      minBarge: 0.04,
      bargeDelta: 0.03,
      silenceMs: 850,
      bargeFrames: 3,
    };
  }
  if (sensitivity === "strict") {
    return {
      minSpeech: 0.05,
      speechDelta: 0.035,
      minBarge: 0.08,
      bargeDelta: 0.055,
      silenceMs: 1150,
      bargeFrames: 5,
    };
  }
  return {
    minSpeech: 0.032,
    speechDelta: 0.022,
    minBarge: 0.06,
    bargeDelta: 0.04,
    silenceMs: 950,
    bargeFrames: 4,
  };
}

export function formatLivePrompt(text, settings = DEFAULT_LIVE_SETTINGS) {
  const clean = String(text || "").trim();
  if (!clean) return "";
  if (!settings?.concise) return clean;
  return clean + "\n\n(Voice mode: keep your reply concise and conversational.)";
}

export function speechText(markdown, { skipCodeBlocks = true } = {}) {
  if (typeof markdown !== "string") return "";
  let text = markdown.replace(/\r\n?/g, "\n");
  if (skipCodeBlocks) {
    text = text.replace(/```[\s\S]*?```/g, "\nCode block omitted.\n");
  } else {
    text = text.replace(/```[a-z0-9_-]*\n?([\s\S]*?)```/gi, "\n$1\n");
  }
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
  text = text.replace(/\[([^\]]+)\]\((?:https?:\/\/[^)]+)\)/g, "$1");
  text = text.replace(/https?:\/\/\S+/g, "link");
  text = text.replace(/^\s*#{1,6}\s+/gm, "");
  text = text.replace(/^\s*>\s?/gm, "");
  text = text.replace(/^\s*[-*+]\s+/gm, "");
  text = text.replace(/^\s*\d+\.\s+/gm, "");
  text = text.replace(/\*+([^*]+)\*+/g, "$1");
  text = text.replace(/_+([^_]+)_+/g, "$1");
  text = text.replace(/`([^`]+)`/g, "$1");
  text = text.replace(/\n{2,}/g, ". ");
  text = text.replace(/[ \t\n]+/g, " ").trim();
  return text;
}

export function splitSentences(text) {
  const cleaned = String(text || "").trim();
  if (!cleaned) return [];
  const chunks = [];
  for (const line of cleaned.split(/\n+/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.match(/[^.!?。！？]+[.!?。！？]+|[^.!?。！？]+$/g) || [
      trimmed,
    ];
    for (const part of parts) {
      const s = part.trim();
      if (s) chunks.push(s);
    }
  }
  return chunks;
}

export function nextSpeakableChunks(
  fullText,
  spokenCount,
  { streaming = false, skipCodeBlocks = true } = {},
) {
  const clean = speechText(fullText, { skipCodeBlocks });
  const sentences = splitSentences(clean);
  if (!sentences.length) return { chunks: [], nextCount: spokenCount };
  const hasCompleteEnd = /[.!?。！？]["')\]”’]*$/.test(clean);
  const limit =
    streaming && !hasCompleteEnd
      ? Math.max(0, sentences.length - 1)
      : sentences.length;
  if (limit <= spokenCount) return { chunks: [], nextCount: spokenCount };
  return {
    chunks: sentences.slice(spokenCount, limit),
    nextCount: limit,
  };
}

export function createPcmRingBuffer(maxSamples) {
  const limit = Math.max(1, Math.floor(maxSamples));
  let chunks = [];
  let totalSamples = 0;
  return {
    push(frame) {
      if (!frame?.length) return;
      const copy = new Float32Array(frame);
      chunks.push(copy);
      totalSamples += copy.length;
      while (totalSamples > limit && chunks.length > 1) {
        const overflow = totalSamples - limit;
        if (chunks[0].length <= overflow) {
          totalSamples -= chunks[0].length;
          chunks.shift();
        } else {
          chunks[0] = chunks[0].subarray(overflow);
          totalSamples -= overflow;
        }
      }
      if (totalSamples > limit && chunks.length === 1) {
        chunks[0] = chunks[0].subarray(chunks[0].length - limit);
        totalSamples = limit;
      }
    },
    snapshot() {
      return chunks.slice();
    },
    clear() {
      chunks = [];
      totalSamples = 0;
    },
    sampleCount() {
      return totalSamples;
    },
  };
}

export function concatFloat32(frames, maxSamples = 16000 * 120) {
  let total = 0;
  for (const f of frames) total += f.length;
  const length = Math.min(total, maxSamples);
  const out = new Float32Array(length);
  let offset = 0;
  for (const f of frames) {
    if (offset >= length) break;
    const take = Math.min(f.length, length - offset);
    out.set(f.subarray(0, take), offset);
    offset += take;
  }
  return out;
}

export async function loadLiveSettings() {
  const stored = (await chrome.storage.local.get(LIVE_STORAGE_KEY))[
    LIVE_STORAGE_KEY
  ];
  return mergeLiveSettings(stored);
}

export async function saveLiveSettings(settings) {
  const clean = mergeLiveSettings(settings);
  await chrome.storage.local.set({ [LIVE_STORAGE_KEY]: clean });
  return clean;
}

export function createLiveSpeaker({
  account,
  getReader = () => "",
  getSpeed = () => 1,
  onSpeakingChange = () => {},
} = {}) {
  let queue = [];
  let speaking = false;
  let epoch = 0;
  let currentAudio = null;
  let currentUrl = null;
  let currentAbort = null;
  let onIdleCb = null;

  function cleanupAudio() {
    if (currentAbort) {
      try {
        currentAbort.abort();
      } catch {}
      currentAbort = null;
    }
    if (currentAudio) {
      currentAudio.onended = null;
      currentAudio.onerror = null;
      try {
        currentAudio.pause();
      } catch {}
      currentAudio = null;
    }
    if (currentUrl) {
      URL.revokeObjectURL(currentUrl);
      currentUrl = null;
    }
  }

  function stop() {
    const wasSpeaking = speaking;
    epoch++;
    queue = [];
    speaking = false;
    onIdleCb = null;
    cleanupAudio();
    try {
      globalThis.speechSynthesis?.cancel();
    } catch {}
    if (wasSpeaking) onSpeakingChange(false);
  }

  async function speakSystem(text, myEpoch) {
    const synth = globalThis.speechSynthesis;
    if (!synth || typeof globalThis.SpeechSynthesisUtterance !== "function")
      return;
    const readerUri = getReader();
    const speed = Number(getSpeed()) || 1;
    await new Promise((resolve) => {
      if (myEpoch !== epoch) return resolve();
      const utter = new globalThis.SpeechSynthesisUtterance(text);
      utter.rate = speed;
      const voices = synth.getVoices?.() || [];
      const match =
        (readerUri && voices.find((v) => v.voiceURI === readerUri)) ||
        voices.find((v) =>
          v.lang?.startsWith(globalThis.navigator?.language?.slice(0, 2) || "en"),
        ) ||
        voices[0];
      if (match) {
        utter.voice = match;
        if (match.lang) utter.lang = match.lang;
      }
      utter.onend = () => resolve();
      utter.onerror = () => resolve();
      synth.speak(utter);
    });
  }

  async function speakT3Local(text, myEpoch) {
    const acc = account?.();
    if (!acc) throw Error("No active T3 account");
    const speed = Number(getSpeed()) || 1;
    const abort = new AbortController();
    currentAbort = abort;
    const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(45000)]);
    const { token } = await voiceRequest(
      acc,
      "synthesis/local/stream",
      JSON.stringify({
        text,
        voice: "af_heart",
        model: "kokoro",
        language: "auto",
        speed,
      }),
      signal,
    );
    if (myEpoch !== epoch) return;
    const res = await fetch(
      acc.origin +
        "/api/voice/synthesis/audio?token=" +
        encodeURIComponent(token),
      { signal, redirect: "error", cache: "no-store", credentials: "omit" },
    );
    if (!res.ok) throw Error("T3 TTS HTTP " + res.status);
    const blob = await res.blob();
    if (myEpoch !== epoch) return;
    const url = URL.createObjectURL(blob);
    currentUrl = url;
    const audio = new Audio(url);
    currentAudio = audio;
    await new Promise((resolve) => {
      audio.onended = () => {
        cleanupAudio();
        resolve();
      };
      audio.onerror = () => {
        cleanupAudio();
        resolve();
      };
      audio.play().catch(() => {
        cleanupAudio();
        resolve();
      });
    });
  }

  async function drain() {
    if (speaking) return;
    speaking = true;
    onSpeakingChange(true);
    const myEpoch = epoch;
    try {
      while (queue.length && myEpoch === epoch) {
        const next = queue.shift();
        if (!next) continue;
        const preferT3 = !getReader();
        if (preferT3) {
          try {
            await speakT3Local(next, myEpoch);
            continue;
          } catch {
            if (myEpoch !== epoch) break;
          }
        }
        await speakSystem(next, myEpoch);
      }
    } finally {
      if (myEpoch === epoch) {
        speaking = false;
        onSpeakingChange(false);
        const cb = onIdleCb;
        onIdleCb = null;
        if (cb) cb();
      }
    }
  }

  function enqueue(chunks, { onIdle = null } = {}) {
    if (!chunks?.length) return;
    queue.push(...chunks);
    if (onIdle) onIdleCb = onIdle;
    void drain();
  }

  return {
    enqueue,
    stop,
    isSpeaking: () => speaking || queue.length > 0,
  };
}

export function createLiveSession({
  account,
  settings,
  speaker,
  getLanguage = () => "auto",
  getTranslate = () => false,
  onState = () => {},
  onLevel = () => {},
  onTranscript = () => {},
  onUtterance = async () => false,
  onInterrupt = async () => {},
  onError = () => {},
}) {
  let running = false;
  let muted = false;
  let state = "idle"; // "idle" | "listening" | "thinking" | "speaking" | "waiting" | "muted"
  let stream = null;
  let audioCtx = null;
  let workletNode = null;
  let preRoll = null;

  let activeRunId = null;
  let lastSeenRunId = null;
  let lastSeenMessageId = null;
  let baselineRunId = null;
  let baselineMessageId = null;
  let awaitingNewReply = false;
  let latestActiveRun = false;
  let announcedWaiting = false;
  let spokenCount = 0;
  let sendingUtterance = false;

  let vad = vadThresholds(settings?.vadSensitivity);
  let noiseFloor = 0.01;
  let bargeFrames = 0;
  let speechActive = false;
  let silenceMs = 0;
  let lastFrameAt = 0;
  let turnFrames = [];
  let turnSamples = 0;
  let liveStream = null;
  let liveAbort = null;
  let liveRetried = false;
  let supportsStreaming = false;

  function setState(next) {
    state = next;
    onState(next);
  }

  function discardTurn() {
    speechActive = false;
    silenceMs = 0;
    turnFrames = [];
    turnSamples = 0;
    liveRetried = false;
    if (liveAbort) {
      try {
        liveAbort.abort();
      } catch {}
      liveAbort = null;
    }
    liveStream = null;
  }

  function resumeListening() {
    if (!running) return;
    if (muted) {
      setState("muted");
    } else {
      setState("listening");
    }
    onTranscript("");
  }

  async function dispatchUtterance(text) {
    const clean = String(text || "").trim();
    if (!clean || !running || sendingUtterance) return;
    sendingUtterance = true;
    speaker.stop();
    baselineRunId = lastSeenRunId;
    baselineMessageId = lastSeenMessageId;
    activeRunId = null;
    latestActiveRun = false;
    announcedWaiting = false;
    spokenCount = 0;
    awaitingNewReply = true;
    onTranscript(clean);
    setState("thinking");
    try {
      const sent = await onUtterance(clean);
      if (sent === false && running) {
        awaitingNewReply = false;
        resumeListening();
      }
    } catch (e) {
      awaitingNewReply = false;
      onError(e);
      if (running) resumeListening();
    } finally {
      sendingUtterance = false;
    }
  }

  function startTurn() {
    if (!running || speechActive || muted) return;
    speechActive = true;
    silenceMs = 0;
    turnFrames = preRoll ? preRoll.snapshot() : [];
    turnSamples = turnFrames.reduce((sum, f) => sum + f.length, 0);
    liveRetried = false;
    onTranscript("Listening…");
    if (supportsStreaming && account?.()) {
      const abort = new AbortController();
      liveAbort = abort;
      const opts = speechOptions(getLanguage(), getTranslate());
      liveStream = streamSpeech(account(), opts, (partial) => {
        if (running && speechActive && partial) onTranscript(partial);
      }, abort.signal);
      if (turnFrames.length) {
        const pre = concatFloat32(turnFrames);
        liveStream.feed(pre, pre.length);
      }
    }
  }

  async function finishTurn() {
    if (!speechActive) return;
    const frames = turnFrames;
    const streamHandle = liveStream;
    const abort = liveAbort;
    speechActive = false;
    silenceMs = 0;
    turnFrames = [];
    turnSamples = 0;
    liveStream = null;
    liveAbort = null;
    if (!running || !frames.length) return;
    const samples = concatFloat32(frames);
    if (samples.length < 4000) {
      if (abort) {
        try {
          abort.abort();
        } catch {}
      }
      resumeListening();
      return;
    }
    setState("thinking");
    try {
      let text = "";
      if (streamHandle) {
        const streamed = await streamHandle.finish();
        if (typeof streamed === "string" && streamed.trim()) {
          text = streamed.trim();
        }
      }
      if (!text && running && account?.()) {
        const res = await voiceRequest(
          account(),
          "transcribe",
          speechBody(samples, getLanguage(), getTranslate()),
          AbortSignal.timeout(60000),
        );
        text = String(res?.text || "").trim();
      }
      if (!running) return;
      if (text) {
        await dispatchUtterance(text);
      } else {
        resumeListening();
      }
    } catch (e) {
      if (running) {
        onError(e);
        resumeListening();
      }
    }
  }

  function handleFrame(frame) {
    if (!running || !frame?.length) return;
    const sampleRate = audioCtx?.sampleRate || 16000;
    const dt = (frame.length / sampleRate) * 1000;

    let sum = 0;
    for (let i = 0; i < frame.length; i++) sum += frame[i] * frame[i];
    const rms = Math.sqrt(sum / frame.length);
    const level = muted ? 0 : Math.min(1, rms * 6);
    onLevel(level);

    if (!muted && state === "listening" && !speechActive && rms < 0.08) {
      noiseFloor = noiseFloor * 0.95 + rms * 0.05;
    }
    const speechThresh = Math.max(vad.minSpeech, noiseFloor + vad.speechDelta);
    const bargeThresh = Math.max(vad.minBarge, noiseFloor + vad.bargeDelta);

    // Instant barge-in while T3 is speaking
    if (settings?.bargeIn && !muted && state === "speaking") {
      if (rms > bargeThresh) {
        bargeFrames++;
        if (bargeFrames >= vad.bargeFrames) {
          bargeFrames = 0;
          skipSpeech();
        }
      } else {
        bargeFrames = 0;
      }
      return;
    }
    bargeFrames = 0;

    if (muted || state !== "listening") {
      if (!speechActive && preRoll) preRoll.push(frame);
      return;
    }

    if (!speechActive) {
      if (preRoll) preRoll.push(frame);
      if (rms > speechThresh) {
        startTurn();
      }
      return;
    }

    // Active speech turn
    const copy = new Float32Array(frame);
    if (turnSamples + copy.length <= 16000 * 120) {
      turnFrames.push(copy);
      turnSamples += copy.length;
    }
    if (liveStream) {
      if (liveStream.offline && !liveRetried) {
        liveRetried = true;
        liveStream = null;
      } else {
        liveStream.feed(copy, copy.length);
      }
    }

    if (rms > speechThresh) {
      silenceMs = 0;
    } else {
      silenceMs += dt;
      if (silenceMs >= vad.silenceMs || turnSamples >= 16000 * 115) {
        void finishTurn();
      }
    }
  }

  function skipSpeech() {
    if (!running) return;
    const wasActiveRun = latestActiveRun;
    speaker.stop();
    awaitingNewReply = false;
    if (wasActiveRun) {
      Promise.resolve(onInterrupt()).catch(() => {});
    }
    resumeListening();
  }

  async function start() {
    if (running) return;
    const acc = account?.();
    if (!acc) throw Error("Connect to T3 before starting Live voice.");
    const status = await voiceRequest(
      acc,
      "status",
      undefined,
      AbortSignal.timeout(12000),
    );
    if (["unsupported", "unavailable", "not-installed"].includes(status.state)) {
      throw Error("Choose and install a local model in T3 Settings → Voice.");
    }
    supportsStreaming = !!(
      status.supportsStreamPcm16 ||
      status.supportsStreaming ||
      status.supportsBufferedStreaming
    );

    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioCtx) throw Error("Web Audio is not available in this browser.");
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    audioCtx = new AudioCtx({ sampleRate: 16000 });
    await audioCtx.resume();
    await audioCtx.audioWorklet.addModule(
      globalThis.chrome?.runtime?.getURL
        ? globalThis.chrome.runtime.getURL("voice-worklet.js")
        : new URL("./voice-worklet.js", import.meta.url).href,
    );
    const source = audioCtx.createMediaStreamSource(stream);
    workletNode = new globalThis.AudioWorkletNode(audioCtx, "tea-mono");
    preRoll = createPcmRingBuffer(Math.round((audioCtx.sampleRate || 16000) * 0.32));
    workletNode.port.onmessage = (event) => handleFrame(event.data);
    source.connect(workletNode);

    running = true;
    muted = false;
    lastFrameAt = 0;
    vad = vadThresholds(settings?.vadSensitivity);
    resumeListening();
  }

  function onAssistantUpdate({
    runId = null,
    messageId = null,
    text = "",
    streaming = false,
    activeRun = false,
    waiting = false,
  }) {
    if (runId) lastSeenRunId = runId;
    if (messageId) lastSeenMessageId = messageId;
    if (!running || state === "listening" || state === "muted") return;
    latestActiveRun = !!activeRun;

    if (awaitingNewReply) {
      const isNewRun = !!runId && runId !== baselineRunId;
      const isNewMessage = !!messageId && messageId !== baselineMessageId;
      if (!activeRun && !isNewRun && !isNewMessage && !waiting) return;
      awaitingNewReply = false;
    }

    if (waiting) {
      if (!announcedWaiting) {
        announcedWaiting = true;
        setState("waiting");
        onTranscript("Approval or input needed in panel");
        speaker.enqueue(["Waiting for your input in the panel."]);
      }
      return;
    }

    if (state === "waiting") {
      announcedWaiting = false;
      setState("thinking");
    }

    if (runId && activeRunId && runId !== activeRunId) return;
    if (runId && !activeRunId) activeRunId = runId;

    if (text) {
      const { chunks, nextCount } = nextSpeakableChunks(text, spokenCount, {
        streaming: !!(streaming || activeRun),
        skipCodeBlocks: settings?.skipCodeBlocks !== false,
      });
      if (chunks.length) {
        spokenCount = nextCount;
        setState("speaking");
        speaker.enqueue(chunks, {
          onIdle: () => {
            if (running && !latestActiveRun && state === "speaking") {
              resumeListening();
            }
          },
        });
      }
    }

    if (!activeRun && !streaming && !speaker.isSpeaking()) {
      resumeListening();
    }
  }

  function setMuted(next) {
    muted = !!next;
    if (!running) return;
    if (muted) {
      discardTurn();
      setState("muted");
    } else if (state === "muted") {
      resumeListening();
    }
  }

  function stop() {
    if (!running) return;
    running = false;
    discardTurn();
    speaker.stop();
    if (workletNode) {
      try {
        workletNode.port.onmessage = null;
        workletNode.disconnect();
      } catch {}
      workletNode = null;
    }
    preRoll = null;
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    if (stream) {
      for (const track of stream.getTracks()) track.stop();
      stream = null;
    }
    onLevel(0);
    onTranscript("");
    setState("idle");
  }

  return {
    start,
    stop,
    setMuted,
    skipSpeech,
    onAssistantUpdate,
    handleFrame,
    isRunning: () => running,
    isMuted: () => muted,
    getState: () => state,
  };
}
