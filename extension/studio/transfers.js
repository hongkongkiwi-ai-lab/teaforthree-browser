// Each review is bound to one document. Fetches stay in the page's origin.
export async function transferPage(op, data) {
  const fail = (error) => ({ error });
  if (
    location.href !== data.url ||
    document.querySelector("input[type=password]")
  )
    return fail("Check the page and sign in manually.");
  const visible = (e) =>
    e.getClientRects().length &&
    e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
    !e.closest("[hidden],[inert],[aria-hidden=true]");
  const choices = () =>
    [...document.querySelectorAll("input[type=file]")].filter(
      (e) =>
        visible(e) &&
        !e.disabled &&
        !e.files.length &&
        !e.multiple &&
        (!e.form || new URL(e.form.action).origin === location.origin),
    );
  const name = (e) =>
    (e.labels?.[0]?.innerText || e.ariaLabel || e.name || "")
      .trim()
      .slice(0, 120);
  if (op === "inputs") {
    const all = choices()
      .filter((e) => name(e))
      .slice(0, 20);
    globalThis.__teaFiles = {
      all,
      key: data.key,
      text: document.body.innerText,
      until: Date.now() + 120000,
      details: all.map((e) => [name(e), e.accept, e.form?.action]),
    };
    return all.map((e) => ({ label: name(e), accept: e.accept }));
  }
  if (op === "upload") {
    const saved = globalThis.__teaFiles;
    delete globalThis.__teaFiles;
    const e = saved?.all[data.index];
    if (
      !e ||
      saved.key !== data.key ||
      Date.now() > saved.until ||
      saved.text !== document.body.innerText ||
      !choices().includes(e) ||
      JSON.stringify(saved.details[data.index]) !==
        JSON.stringify([name(e), e.accept, e.form?.action])
    )
      return fail("Page or file control changed. Nothing attached.");
    const bytes = Uint8Array.from(atob(data.bytes), (c) => c.charCodeAt(0));
    const file = new File([bytes], data.name, { type: data.type });
    const dt = new DataTransfer();
    dt.items.add(file);
    e.files = dt.files;
    for (const type of ["input", "change"])
      e.dispatchEvent(new Event(type, { bubbles: true }));
    await new Promise((r) => setTimeout(r, 300));
    return e.isConnected &&
      e.files[0]?.name === file.name &&
      e.files[0]?.size === file.size
      ? "Verified in the file field. Check the site for server confirmation."
      : "Outcome uncertain. Check the site before retrying.";
  }
  const links = () =>
    [
      ...new Set(
        [...document.querySelectorAll("a[href]")]
          .filter(visible)
          .map((e) => e.href)
          .filter((href) => {
            try {
              const u = new URL(href);
              return (
                u.origin === location.origin &&
                !u.username &&
                !u.password &&
                !u.search &&
                !u.hash &&
                /\.(csv|txt|pdf|png|jpe?g|webp|md|tsv)$/i.test(u.pathname) &&
                u.protocol === location.protocol
              );
            } catch {
              return false;
            }
          }),
      ),
    ].slice(0, 60);
  if (op === "links") return links();
  if (op !== "fetch" || !links().includes(data.href))
    return fail("Link changed.");
  try {
    const response = await fetch(data.href, {
      mode: "same-origin",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    });
    if (
      !response.ok ||
      !response.body ||
      Number(response.headers.get("content-length")) > 4194304 ||
      /html|javascript|xml/i.test(response.headers.get("content-type") || "")
    )
      return fail("Unavailable, unsupported or too large.");
    const reader = response.body.getReader();
    let raw = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (raw.length + value.length > 4194304) {
        await reader.cancel();
        return fail("Over 4 MB.");
      }
      for (let i = 0; i < value.length; i += 16384)
        raw += String.fromCharCode(...value.subarray(i, i + 16384));
    }
    if (!raw.length || location.href !== data.url)
      return fail("Empty response or navigation.");
    return { bytes: btoa(raw), size: raw.length };
  } catch {
    return fail("Fetch failed or redirected.");
  }
}
export function safeName(href) {
  const segment = new URL(href).pathname.split("/").pop();
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {}
  return (
    decoded
      .replace(/[^A-Za-z0-9._ -]/g, "_")
      .slice(-100)
      .replace(/^[ .]+/, "") || "download"
  );
}
export function transfers({
  active,
  check,
  run,
  show,
  hint,
  el,
  btn,
  row,
  field,
  label,
  assertTab,
  download,
  put,
  get,
  report,
  dialog,
}) {
  const receipt = async (entries) => {
    await put("receipt", entries);
  };
  const review = (entries) =>
    show(
      "Transfer receipt",
      el("pre", entries.map((e) => e.name + " · " + e.status).join("\n")),
      btn("Export manifest", () =>
        download(
          "transfers.json",
          JSON.stringify(entries, null, 2),
          "application/json",
        ),
      ),
      btn("Clear receipt", async () => {
        await receipt([]);
        dialog.close();
      }),
    );
  async function uploads() {
    const t = await active(),
      url = check(t).href,
      key = crypto.randomUUID();
    const { result, doc } = await run(t, "inputs", { url, key }, transferPage);
    if (!result.length)
      throw Error("Choose a page with an empty, visible labeled file field.");
    const target = el("select");
    target.setAttribute("aria-label", "File field");
    result.forEach((f, i) =>
      target.add(new Option(f.label + " · " + (f.accept || "any type"), i)),
    );
    const input = field("Local file", "", "file");
    input.accept = ".txt,.csv,.pdf,.png,.jpg,.jpeg,.webp,.md,.tsv";
    show(
      "Attach to website",
      hint(
        "Up to 4 MB. Choose a non-sensitive document or image. The site can upload immediately.",
      ),
      target,
      input,
      btn("Review file", () => {
        const file = input.files[0],
          index = +target.value;
        if (
          !file ||
          file.size > 4194304 ||
          !file.size ||
          !/\.(csv|txt|pdf|png|jpe?g|webp|md|tsv)$/i.test(file.name) ||
          /password|secret|token|credential/i.test(file.name)
        )
          throw Error("Use an allowed non-sensitive file.");
        show(
          "Confirm website transfer",
          el("strong", check(t).origin + check(t).pathname),
          el(
            "pre",
            t.title +
              "\n" +
              result[index].label +
              "\n" +
              file.name +
              " · " +
              file.size +
              " bytes",
          ),
          hint(
            "Verify the signed-in account on the page. This releases the file to that site immediately.",
          ),
          btn("Give file to website", async () => {
            await assertTab(t);
            const encoded = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result.split(",")[1]);
              reader.onerror = () => reject(Error("Cannot read file."));
              reader.readAsDataURL(file);
            });
            const entries = [
              {
                time: Date.now(),
                origin: check(t).origin,
                name: file.name,
                size: file.size,
                status: "Unconfirmed. Check the page first.",
              },
            ];
            await receipt(entries);
            try {
              await assertTab(t);
              const r = await run(
                t,
                "upload",
                {
                  url,
                  key,
                  index,
                  bytes: encoded,
                  name: file.name,
                  type: file.type,
                },
                transferPage,
                doc,
              );
              entries[0].status = r.result;
            } catch (e) {
              entries[0].status = "Unconfirmed · " + e.message;
            }
            await receipt(entries);
            review(entries);
          }),
        );
      }),
    );
  }
  async function downloads() {
    const t = await active(),
      url = check(t).href;
    const { result, doc } = await run(t, "links", { url }, transferPage);
    if (!result.length)
      throw Error("No visible direct file links on this site.");
    const list = el("article"),
      selected = new Set();
    for (const href of result) {
      const c = field("Select file", "", "checkbox");
      c.oninput = () =>
        c.checked ? selected.add(href) : selected.delete(href);
      list.append(label(new URL(href).pathname, c));
    }
    show(
      "Choose files",
      hint(
        "Up to 10 direct links on " +
          check(t).origin +
          " · 4 MB each. Redirects are blocked.",
      ),
      list,
      btn("Review downloads", () => {
        if (!selected.size || selected.size > 10)
          throw Error("Choose 1–10 files.");
        const hrefs = [...selected];
        const entries = hrefs.map((href) => ({
          origin: check(t).origin,
          name: safeName(href),
          status: "Skipped",
        }));
        show(
          "Confirm " + entries.length + " downloads",
          hint(
            "Chrome downloads access is optional and can be revoked under Site access. Existing files are kept.",
          ),
          el(
            "pre",
            hrefs.map((h, i) => h + " → " + entries[i].name).join("\n"),
          ),
          btn("Download selected", async () => {
            if (
              !(await chrome.permissions.request({
                permissions: ["downloads"],
              }))
            )
              throw Error("Permission declined.");
            let cancel = false,
              current;
            const stop = () => {
              cancel = true;
              if (current != null)
                chrome.downloads.cancel(current).catch(() => {});
            };
            dialog.addEventListener("close", stop, { once: true });
            show("Downloading", btn("Cancel remaining", stop));
            try {
              for (const [i, href] of hrefs.entries()) {
                if (cancel) break;
                const item = entries[i];
                report(i + 1 + " of " + entries.length + " · " + item.name);
                let blobURL;
                try {
                  await assertTab(t);
                  const { result: r } = await run(
                    t,
                    "fetch",
                    { url, href },
                    transferPage,
                    doc,
                  );
                  if (cancel) break;
                  item.size = r.size;
                  item.time = Date.now();
                  const bytes = Uint8Array.from(atob(r.bytes), (c) =>
                    c.charCodeAt(0),
                  );
                  blobURL = URL.createObjectURL(
                    new Blob([bytes], { type: "application/octet-stream" }),
                  );
                  item.status = "Unconfirmed";
                  await receipt(entries);
                  if (cancel) break;
                  current = await chrome.downloads.download({
                    url: blobURL,
                    filename: item.name,
                    conflictAction: "uniquify",
                    saveAs: false,
                  });
                  item.id = current;
                  if (cancel)
                    await chrome.downloads.cancel(current).catch(() => {});
                  for (let n = 0; n < 100; n++) {
                    const [d] = await chrome.downloads.search({ id: current });
                    if (!d) break;
                    if (d.state !== "in_progress") {
                      item.status = d.state;
                      item.savedAs = d.filename.split(/[\\/]/).pop();
                      break;
                    }
                    await new Promise((resolve) => setTimeout(resolve, 150));
                  }
                  if (item.status === "Unconfirmed") {
                    cancel = true;
                    await chrome.downloads.cancel(current).catch(() => {});
                  }
                } catch {
                  item.status = cancel ? "Canceled" : "Failed or unavailable";
                } finally {
                  if (blobURL) URL.revokeObjectURL(blobURL);
                  current = null;
                }
                await receipt(entries);
              }
            } finally {
              dialog.removeEventListener("close", stop);
              await receipt(entries);
            }
            if (
              dialog.open &&
              dialog.querySelector("h2").textContent === "Downloading"
            )
              review(entries);
          }),
        );
      }),
    );
  }
  return async () => {
    const prior = await get("receipt");
    show(
      "Website files",
      hint(
        "Files go directly between your device and the website. The last receipt includes filenames and the site. Clear it after use.",
      ),
      row(btn("Download files", downloads), btn("Upload file", uploads)),
      ...(prior?.length ? [btn("Last receipt", () => review(prior))] : []),
    );
  };
}
