import { uuid } from "../t3.js";
export function actionable(projection) {
  const {
    runtimeRequests = [],
    turnItems = [],
    visibleTurnItems = [],
  } = projection;
  const result = [];
  for (const req of runtimeRequests) {
    if (
      req.status !== "pending" ||
      !req.id ||
      !["live", "message"].includes(req.responseCapability?.type)
    )
      continue;
    const item = [...turnItems, ...visibleTurnItems].find(
      (i) =>
        i.requestId === req.id &&
        ["approval_request", "user_input_request"].includes(i.type),
    );
    if (
      !item ||
      item.fullAccessOverride ||
      projection.thread?.runtimeMode !== "approval-required" ||
      projection.thread.archivedAt
    )
      continue;
    if (item.type === "approval_request") {
      if (
        !["accept", "decline"].every((d) =>
          item.options?.some((o) => o.decision === d),
        ) ||
        !["command", "file-read", "file-change"].includes(req.kind) ||
        item.requestKind !== req.kind ||
        !item.prompt?.trim()
      )
        continue;
    } else if (
      req.kind !== "user_input" ||
      !item.questions?.length ||
      item.questions.some(
        (q) =>
          q.multiSelect ||
          !q.id ||
          !q.question ||
          /password|token|one.time|credential|secret|otp|passcode/i.test(
            q.question,
          ),
      )
    )
      continue;
    result.push({ req, item });
  }
  return result;
}
export function requestCards(p, { button, el, confirm, api, read, active }) {
  const cards = [];
  const id = p.thread.id,
    connection = api();
  for (const entry of actionable(p)) {
    const { item, req } = entry;
    const respond = async (data) => {
      if (!active(id) || connection !== api())
        throw Error("The conversation changed.");
      const current = await api().thread(id);
      if (
        !active(id) ||
        connection !== api() ||
        current.thread.projectId !== p.thread.projectId ||
        current.thread.runtimeMode !== p.thread.runtimeMode ||
        !actionable(current).some(
          (e) => JSON.stringify(e) === JSON.stringify(entry),
        )
      )
        throw Error("Request changed. Refresh the conversation.");
      await connection.dispatch({
        type: "runtime-request.respond",
        commandId: uuid(),
        threadId: id,
        requestId: req.id,
        ...data,
      });
      await read();
    };
    if (item.type === "approval_request") {
      cards.push(
        button("Review T3 " + req.kind, async () => {
          const nodes = [
            el("strong", p.thread.title),
            el("small", "Project " + p.thread.projectId),
            el("pre", item.prompt),
            el("div", item.reason || ""),
            el(
              "div",
              "This grants a single T3 provider request. Check the exact operation and project. Use T3 for additional details.",
            ),
          ];
          if (await confirm("Allow this request?", nodes, "Allow once"))
            await respond({ decision: "accept" });
        }),
      );
      cards.push(
        button("Decline T3 request", async () => {
          if (
            await confirm(
              "Decline request?",
              [el("pre", item.prompt)],
              "Decline",
            )
          )
            await respond({ decision: "decline" });
        }),
      );
    } else {
      cards.push(
        button("Answer in Tea", async () => {
          const nodes = [
            el("strong", p.thread.title),
            el("small", "Do not enter passwords or private credentials."),
          ];
          const fields = item.questions.map((q) => {
            const input = el(
              q.options?.length && !q.allowCustomAnswer ? "select" : "textarea",
            );
            input.setAttribute("aria-label", q.question);
            if (input.tagName === "SELECT") {
              input.add(new Option("Choose an answer", ""));
              q.options.forEach((o) =>
                input.add(new Option(o.label, o.value ?? o.label)),
              );
            } else if (q.options?.length)
              nodes.push(
                el("small", q.options.map((o) => o.label).join(" · ")),
              );
            nodes.push(el("div", q.question), input);
            return input;
          });
          if (await confirm("T3 needs your input", nodes, "Send answers")) {
            const answers = Object.fromEntries(
              item.questions.map((q, i) => [q.id, fields[i].value.trim()]),
            );
            if (Object.values(answers).some((v) => !v))
              throw Error("Please answer all questions.");
            await respond({ answers });
          }
        }),
      );
    }
  }
  return cards;
}
