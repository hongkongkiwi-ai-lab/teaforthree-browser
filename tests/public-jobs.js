// Explicit opt-in only. Anonymous search with a temporary profile. No account or T3 pairing.
import { launch } from "./live.js";
import {
  mkdtempSync,
  cpSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
if (process.env.TEA_PUBLIC_JOBS !== "yes")
  throw Error("Set TEA_PUBLIC_JOBS=yes to run the public LinkedIn smoke test.");
const dir = mkdtempSync(join(tmpdir(), "tea-public-"));
import { createServer } from "node:http";
const server = createServer((req, res) => {
  const fixture = {
    "/.well-known/t3/environment": {
      orchestrationProtocolVersion: 2,
      environmentId: "fixture",
      label: "Local fixture",
    },
    "/oauth/token": {
      token_type: "Bearer",
      access_token: "fixture",
      scope: "orchestration:read orchestration:operate",
      expires_in: 900,
    },
    "/api/orchestration/shell": {
      projects: [{ id: "test", title: "Local fixture" }],
      threads: [],
    },
  };
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(fixture[req.url] ?? {}));
});
let ctx;
try {
  cpSync(process.env.SIDECAR_TEST_EXTENSION || "extension", dir, {
    recursive: true,
  });
  const path = join(dir, "manifest.json"),
    m = JSON.parse(readFileSync(path));
  m.host_permissions.push("https://www.linkedin.com/*");
  writeFileSync(path, JSON.stringify(m));
  process.env.SIDECAR_TEST_EXTENSION = dir;
  const result = await launch();
  ctx = result.ctx;
  const { panel } = result;
  panel.setDefaultTimeout(10000);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  await panel.fill(
    "#link",
    "http://127.0.0.1:" + server.address().port + "/pair#token=fixture",
  );
  await panel.click("#connect button");
  await panel.waitForSelector("#empty");
  await panel.click("#moreTasks summary");
  await panel
    .locator("#suggestions")
    .getByText("Find jobs on LinkedIn")
    .click();
  await panel.getByPlaceholder("Role or keywords").fill("Software engineer");
  await panel.getByPlaceholder("Location", { exact: true }).fill("London");
  const created = ctx.waitForEvent("page", { timeout: 15000 });
  await panel.click("#ok");
  const page = await created;
  await page.waitForLoadState("domcontentloaded", { timeout: 15000 });
  const url = new URL(page.url());
  if (
    url.origin !== "https://www.linkedin.com" ||
    url.pathname !== "/jobs/search/"
  )
    throw Error(
      "The public search left the expected results route. Stopped without signing in.",
    );
  const count = await page.locator('a[href*="/jobs/view/"]').count();
  if (!count)
    throw Error(
      "Public search returned no job links. Stopped without signing in.",
    );
  await panel.getByText("Review results", { exact: true }).click();
  const text = await panel.getByLabel("Results to include").inputValue();
  if (!/engineer/i.test(text))
    throw Error("Review text did not include an engineering role.");
  await panel.click("#cancel");
  console.log(
    "Pass: public job links and reviewable text in an isolated profile. Cancelled before sharing.",
  );
} finally {
  server.close();
  await ctx?.close();
  rmSync(dir, { recursive: true, force: true });
}
