import { mkdirSync, writeFileSync, copyFileSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
const support = join(homedir(), "Library", "Application Support"),
  dir = join(support, "Tea for Three");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const script = join(dir, "tea.mjs"),
  wrapper = join(dir, "native");
copyFileSync(
  new URL("../extension/layout.mjs", import.meta.url),
  join(dir, "layout.mjs"),
);
import { readFileSync } from "node:fs";
writeFileSync(
  script,
  readFileSync(new URL("tea.mjs", import.meta.url), "utf8").replace(
    "../extension/layout.mjs",
    "./layout.mjs",
  ),
);
const quote = (s) => "'" + s.replaceAll("'", "'\\''") + "'";
writeFileSync(
  wrapper,
  "#!/bin/sh\nexec " +
    quote(process.execPath) +
    " " +
    quote(script) +
    ' --native "$@"\n',
);
chmodSync(wrapper, 0o700);
for (const browser of ["Google/Chrome", "Microsoft Edge"]) {
  const hosts = join(support, browser, "NativeMessagingHosts");
  mkdirSync(hosts, { recursive: true });
  writeFileSync(
    join(hosts, "app.teaforthree.board.json"),
    JSON.stringify(
      {
        name: "app.teaforthree.board",
        description: "Tea shared boards",
        path: wrapper,
        type: "stdio",
        allowed_origins: [
          "chrome-extension://gkgdpjkpniggjcpbmainkaifljdpcebp/",
          "chrome-extension://iddjojblmahmdkmabdikikpaggppcjfj/",
        ],
      },
      null,
      2,
    ),
  );
}
console.log(script);
