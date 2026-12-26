#!/usr/bin/env node
const fs = require("fs"),
  dir = __dirname + "/../";
const log = (m) => fs.appendFileSync(dir + "calls", m + "\n");
log(
  process.argv
    .slice(2)
    .filter((x) => !x.includes("="))
    .join(" ")
    .slice(0, 50),
);
if (process.argv.includes("--version")) {
  console.log("codex-cli 0.150.0");
  process.exit();
}
const send = (x) => console.log(JSON.stringify(x));
const thread = {
  projectId: null,
  sessionId: crypto.randomUUID(),
  id: crypto.randomUUID(),
  createdAt: Math.floor(Date.now() / 1000),
  updatedAt: Math.floor(Date.now() / 1000),
  preview: "",
  ephemeral: true,
  modelProvider: "openai",
  status: { type: "idle" },
  path: null,
  cwd: dir + "project",
  cliVersion: "0.150.0",
  source: "cli",
  gitInfo: null,
  turns: [],
};
const reply = {
  thread,
  model: "gpt-5.4",
  modelProvider: "openai",
  cwd: thread.cwd,
  approvalsReviewer: "user",
  approvalPolicy: "untrusted",
  sandbox: { type: "readOnly" },
  reasoningEffort: null,
};
require("readline")
  .createInterface({ input: process.stdin })
  .on("line", (line) => {
    const { method, id, params } = JSON.parse(line);
    if (!method) return;
    log(method);
    if (id === undefined) return;
    const turn = {
      id: crypto.randomUUID(),
      items: [],
      status: "inProgress",
      error: null,
    };
    const results = {
      initialize: {
        userAgent: "fixture",
        platformFamily: "unix",
        platformOs: "macos",
        codexHome: dir + "home",
      },
      "thread/start": reply,
      "thread/resume": reply,
      "thread/read": { thread },
      "account/read": {
        account: { type: "apiKey" },
        requiresOpenaiAuth: false,
      },
      "account/rateLimits/read": {
        rateLimits: {
          limitId: "codex",
          primary: null,
          secondary: null,
          credits: null,
          planType: null,
        },
      },
      "model/list": {
        data: [
          {
            id: "gpt-5.4",
            model: "gpt-5.4",
            displayName: "Test",
            description: "Test",
            supportedReasoningEfforts: [],
            defaultReasoningEffort: "medium",
            isDefault: true,
            hidden: false,
          },
        ],
        nextCursor: null,
      },
      "turn/start": { turn },
      "config/read": { config: {}, origins: {}, layers: [] },
    };
    send({ id, result: results[method] ?? { data: [], nextCursor: null } });
    if (method === "turn/start") {
      const notify = (method, params) =>
        send({
          method,
          params: {
            threadId: thread.id,
            turnId: turn.id,
            startedAtMs: Date.now(),
            completedAtMs: Date.now(),
            ...params,
          },
        });
      const item = {
        type: "agentMessage",
        id: crypto.randomUUID(),
        text: JSON.stringify(params.input ?? []).includes(
          "My shortlist from this conversation",
        )
          ? "Received shortlist in T3."
          : JSON.stringify(params.input ?? []).includes(
                "[Tea for Three widget]",
              )
            ? "| Plan | Cost |\n| --- | --- |\n| Basic | 10 |\n| Plus | 20 |"
            : "Synthetic answer",
        phase: "final_answer",
      };
      setTimeout(() => {
        notify("turn/started", { turn });
        notify("item/started", { item: { ...item, text: "" } });
        if (
          JSON.stringify(params.input ?? []).includes("Synthetic follow-up")
        ) {
          notify("item/agentMessage/delta", {
            itemId: item.id,
            delta: "Synthetic",
          });
          setTimeout(
            () =>
              notify("item/agentMessage/delta", {
                itemId: item.id,
                delta: " ans",
              }),
            1800,
          );
          setTimeout(() => {
            notify("item/agentMessage/delta", {
              itemId: item.id,
              delta: "wer",
            });
            notify("item/completed", { item });
            notify("turn/completed", {
              turn: { ...turn, items: [item], status: "completed" },
            });
          }, 5700);
          return;
        }
        notify("item/agentMessage/delta", {
          itemId: item.id,
          delta: item.text,
        });
        notify("item/completed", { item });
        notify("turn/completed", {
          turn: { ...turn, items: [item], status: "completed" },
        });
      }, 200);
    }
  });
