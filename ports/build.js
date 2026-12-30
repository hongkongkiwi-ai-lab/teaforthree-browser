import { execFileSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  rmSync,
  mkdtempSync,
  readdirSync,
  copyFileSync,
} from "node:fs";
import { join, resolve, relative, dirname } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
const { version } = JSON.parse(readFileSync("extension/manifest.json"));
const base = resolve("teaforthree-" + version);
for (const target of process.argv.includes("--include-safari")
  ? ["firefox", "safari"]
  : ["firefox"]) {
  const stage = mkdtempSync(join(tmpdir(), "tea-port-"));
  try {
    const folder = join(stage, "extension"),
      out = base + "-" + target + ".zip";
    execFileSync("unzip", ["-q", base + "-store.zip", "-d", folder]);
    const path = join(folder, "manifest.json");
    const m = JSON.parse(readFileSync(path));
    assert.equal(m.version, version);
    assert.ok(!m.update_url);
    delete m.minimum_chrome_version;
    delete m.side_panel;
    delete m.storage;
    m.permissions = m.permissions.filter((p) => p !== "sidePanel");
    const firefox = target === "firefox";
    if (firefox) {
      // The Firefox package only needs the bundled worker for text extraction.
      for (const file of ["pdf.min.mjs", "pdf.worker.min.mjs"]) {
        const modulePath = join(folder, "pdf", file);
        const source = readFileSync(modulePath, "utf8");
        const worker = file === "pdf.worker.min.mjs";
        const fallback = worker
          ? "`${WasmImage.#_}${this._noWasmFilename}`"
          : "this.workerSrc";
        const dynamic =
          "import(\n/*webpackIgnore: true*/\n/*@vite-ignore*/\n" +
          fallback +
          ")";
        assert.ok(
          source.includes(dynamic) &&
            source.includes('Function("return this")()'),
          "Recheck PDF.js fallbacks after upgrading",
        );
        const fixed = source
          .replace('Function("return this")()', "globalThis")
          .replace(
            dynamic,
            worker
              ? 'Promise.reject(new Error("Optional PDF image decoder unavailable"))'
              : 'import("./pdf.worker.min.mjs")',
          );
        writeFileSync(
          modulePath,
          "// Modified for Tea Firefox: use globalThis and the local PDF worker, omit external decoder fallback.\n" +
            fixed,
        );
      }
      m.background = { scripts: ["worker.js"], type: "module" };
      m.sidebar_action = {
        default_panel: "panel.html",
        default_title: m.name,
        default_icon: m.icons,
        open_at_install: false,
      };
      m.browser_specific_settings = {
        gecko: {
          id: "tea-for-three@hongkongkiwi-browser.github.io",
          strict_min_version: "153.0",
          data_collection_permissions: {
            required: [
              "personallyIdentifyingInfo",
              "authenticationInfo",
              "personalCommunications",
              "browsingActivity",
              "websiteContent",
              "websiteActivity",
            ],
          },
        },
      };
    } else {
      m.action.default_popup = "panel.html";
      m.background = { page: "background.html" };
      writeFileSync(
        join(folder, "background.html"),
        '<!doctype html><meta charset="utf-8"><script type="module" src="worker.js"></script>',
      );
      m.optional_permissions = ["tabs"];
      m.permissions = m.permissions.filter((p) => p !== "contextMenus");
      const css = join(folder, "panel.css");
      writeFileSync(
        css,
        "html,body{width:400px;height:580px!important}\n" +
          readFileSync(css, "utf8"),
      );
    }
    writeFileSync(path, JSON.stringify(m, null, 2) + "\n");
    for (const name of readdirSync(folder, { recursive: true }).filter((n) =>
      n.endsWith(".js"),
    )) {
      const file = join(folder, name);
      let js = readFileSync(file, "utf8");
      if (name === "worker.js" && !firefox) {
        // Safari opens the toolbar popup itself. It has no persistent sidebar.
        const start = js.indexOf("registerSelection();"),
          end = js.indexOf("chrome.commands.onCommand");
        assert.ok(start >= 0 && end > start);
        js = js.slice(0, start) + js.slice(end);
      }
      if (!/\bchrome\b/.test(js)) continue;
      const modulePath = relative(
        dirname(file),
        join(folder, "platform.js"),
      ).replaceAll("\\", "/");
      js = js
        .replaceAll("globalThis.chrome", "chrome")
        .replaceAll("chrome.sidePanel.open", "chrome.openTeaPanel");
      writeFileSync(file, 'import chrome from "./' + modulePath + '";\n' + js);
    }
    copyFileSync("ports/platform.js", join(folder, "platform.js"));
    rmSync(out, { force: true });
    execFileSync("zip", ["-qrX", out, "."], { cwd: folder });
    execFileSync("unzip", ["-t", out]);
    console.log(out);
    if (firefox) {
      const xpi = resolve(`${base}-firefox.xpi`);
      copyFileSync(out, xpi);
      console.log(xpi);
    }
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}
