import { launch } from "./live.js";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
// Only for the isolated local T3 test instance with the synthetic provider.
const url = readFileSync(process.env.SIDECAR_MOCK_PAIR, "utf8").match(
  /Pairing URL: (\S+)/,
)[1];
assert(url.startsWith("http://127.0.0.1:43874/pair#"));
const { ctx, panel } = await launch();
try {
  panel.setDefaultTimeout(12500);
  await panel.fill("#link", url);
  await panel.click("#connect button");
  await panel.waitForSelector("#empty");
  await panel.fill("#provider", "codex");
  await panel.fill("#slug", "gpt-5.4");
  await panel.setInputFiles("#file", "extension/icon128.png");
  await panel.click("#ok");
  await panel.waitForSelector(".chip");
  await panel.fill("#ask", "Synthetic question");
  await panel.click("#send");
  await panel.click("#ok");
  await panel.waitForSelector(".assistant");
  assert.match(await panel.innerText(".assistant"), /Synthetic answer/);
  await panel.waitForSelector("#send");
  await panel.fill("#ask", "Synthetic follow-up");
  await panel.click("#send");
  await panel.waitForFunction(
    () => document.querySelectorAll(".assistant").length === 2,
  );
  await panel.reload();
  await panel.waitForFunction(
    () => document.querySelectorAll(".assistant").length === 2,
  );
  console.log(
    "Real T3 test instance: two replies from fixture provider, conversation restored.",
  );
} catch (e) {
  console.error((await panel.innerText("body")).slice(-580));
  throw e;
} finally {
  await ctx.close();
}
