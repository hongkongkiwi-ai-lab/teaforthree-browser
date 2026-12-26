# T3 Code browser sidebar — product and implementation plan

[Browser feature review and release priorities](docs/browser-feature-audit.md) covers 70 capabilities, including a test target for each of the 64 original scenarios.

**Goal** — Ask about the page you are viewing, direct work across approved tabs, and continue the same task in T3 Code. Make “point at a bug, fix it in my project, prove it works” the signature workflow.

**Current build** — [Supervised tasks](docs/tasks.md) use direct local T3 pairing. See [1.0 verification and limits](docs/verification-1.0.md) for tested behavior. The native host and stack below were initial proposals.

**Original architecture** — A Chrome Manifest V3 side panel talks to a local native messaging host. The host adapts supported T3 interfaces to a narrow protocol. The extension owns tab access and action approval. A separate, explicitly authorized coding thread handles repository work.

**Tech stack** — Proposed TypeScript, React, Vite, Chrome extension APIs, Node.js native host, shared Zod schemas, Vitest and headless Patchright. Chrome on macOS first, matching the current machine. Revisit other Chromium browsers and OS installers after validating the core loop.

**Implementation update** — [Tea for Three 0.1.0](README.md) supersedes the original native host design below. Chrome pairs directly with the running local T3 server through orchestration protocol 2. The shipped version uses plain JavaScript modules, manual context review, supervised threads and per-action confirmation. The remaining release stages are a roadmap. Agent tool isolation remains unproven, so automatic page sharing stays disabled.

**Original design** — Initial planning assumptions follow. See the [64-scenario catalog](docs/use-cases.md) for use cases, sources and release mapping. Release numbers describe proposed scope, not dates or verified parity. Use original UI, copy and icons.

## What to ship first

Prove that one selected passage can become a grounded answer in a real T3 thread, can be followed up in Chrome, and can be reopened in T3. Then add a second tab and a reviewed action. Delay recording and scheduling until a single run can recover reliably.

| Release | User-visible milestone | Catalog IDs |
|---|---|---|
| 0 | Verify safe T3 connection, real browser permissions and round trip | Prerequisite |
| 1 | Ask about a page or selection, follow citations, resume a thread | 01–05, 09, 21, 30, 45, 57 |
| 2 | Compare tabs, point at elements, preview changes, fill reviewed fields | 06–08, 11–14, 22, 31, 35, 44, 46, 58 |
| 3 | Delegate bounded tasks and hand off a bug to a repository | 17–19, 23–26, 28, 32–34, 36–37, 43, 47–50, 52, 54–56, 61–62, 64 |
| 4 | Work with files, connected tools, history and browser diagnostics | 10, 15–16, 27, 38–42, 51, 63 |
| 5 | Record, rerun, schedule and monitor | 20, 29, 53, 59–60 |

## Everyday experience

1. **Connect once.** Install a signed helper or run a local development installer. Show Chrome access, T3 health, runtime permissions, provider and project separately. Offer a synthetic test page. Never ask the user to paste a T3 token.
2. **Open anywhere supported.** Toolbar, configurable shortcut or selection menu opens the panel. Show compact project and thread controls, current page and selected text chips, and a persistent composer. If access is missing, offer a specific grant. Opening the panel or changing tabs sends nothing.
3. **Ask.** Default to selection when present, otherwise visible page text. Offer “Summarize”, “Explain selection” or “Extract table” based on local structure. Preview and remove context. Show source excerpts with jump-to-page links, partial coverage and capture time. Support follow-ups, copy, retry, new thread and Open in T3.
4. **Guide or act.** Guide highlights where to click. Act previews the target, proposed values and consequences. Display running, waiting for approval, waiting for user, paused, stopped, failed and verified states. Pin Stop and Take over above the composer.
5. **Work across tabs.** Add tabs explicitly, name the task group and pin sources. Switching tabs changes the suggested attachment only. Show which tabs are being used, what leaves each site, pending steps and per-tab outcomes. Keep background work out of the user's active tab.
6. **Continue in T3.** Open the returned thread link. For coding, pick a project and review a compact bug report before transfer. Link both threads. Show a verification result in the sidebar. Resuming a thread does not renew old page grants.

Design for keyboard operation, 320–600 px panels, system dark/light mode, visible focus, screen reader status messages, reduced motion and long code blocks. Keep drafts per window and thread. Hide sensitive content in notifications.

## What is known and what must be proven

On this Mac, T3 CLI v0.1.18 exposes thread list, show, start, send and configure. Read-only checks returned project and thread IDs, a link, model, provider, runtime mode, status and message records. Start and send accept stdin and advertise JSON, wait and output schema options. The current thread has full access. Start help did not expose a runtime restriction flag. Project help exposed add, remove and rename. No live model turn, browser grant, streaming, attachment, cancellation or external approval round trip has been tested.

**Critical dependency** — A prompt cannot disable an agent's other tools. Before sending real pages, demonstrate an enforceable restricted T3 execution path with no independent shell, files, network, connectors or browser tools beyond the approved bridge. Test the actual provider configuration. Use a dedicated restricted project/session if supported. If unavailable, propose an upstream T3 capability for restricted turns. Until then, keep automated ingestion disabled and offer local extraction plus a manually reviewed export. Never label a full-access thread “read only”.

### Components and ownership

| Component | Responsibility |
|---|---|
| Panel | Conversation, context preview, tab picker, approval cards, timeline, settings and recovery |
| Service worker | Validate extension senders, manage grants and native port, apply policy, route results and reconcile restart |
| Isolated content script | Extract permitted text and semantic controls, highlight sources, recheck and apply one authorized action |
| Native host | Validate extension origin and message schema, resolve configured T3 binary and project, run fixed commands, normalize output |
| T3 adapter | Advertise actual capabilities, map runs to threads, fetch state, surface questions, handle supported cancellation |
| Optional isolated test runner | Run repository checks in a separate temporary Patchright profile with synthetic data. No transfer of live cookies |

Use [Chrome's side panel](https://developer.chrome.com/docs/extensions/reference/api/sidePanel), [temporary activeTab access](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) and [native messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging). Prefer native messaging for local setup with an allowlisted extension ID and no listening TCP port. The helper adds installation friction. Provide diagnostics, stable development and production IDs, upgrade and clean uninstall. Verify actual Chrome permissions before promising one-click capture.

Start with sidePanel, activeTab, scripting, storage, contextMenus and nativeMessaging. Request site access only when needed. Evaluate tabs, tabGroups, notifications, downloads, history and alarms by feature. Keep debugger access out of the base build. If needed, evaluate a separate developer build. Never request cookie access. Avoid remote scripts and dynamic evaluation.

### Data and action contract

- Every envelope has protocol version, request ID, task ID, type and validated payload. Host methods initially cover health, list threads, start, send and show. Map project aliases to user-configured IDs or paths. Never accept raw commands or arbitrary executable paths from the page or model.
- A source has an opaque ID, window, tab, frame, document ID, origin, sanitized URL, timestamp, selected excerpt, content digest, coverage and truncation flags. Keep the browser ID mapping local. Send text in bounded sections with stable references. Verify quoted text against captured sections before linking. Mark stale evidence after navigation or edits.
- A model response can answer, ask a question or propose one typed operation against a known source and element. Prefer a supported T3 tool API if it provides authenticated task binding. Otherwise test structured output with one proposal per turn. Never parse conversational prose as an action. Reject unknown fields, targets, protocols, raw JavaScript and expired grants.
- Each operation binds task, thread, document, origin, target fingerprint, exact normalized arguments, expiration and one-use nonce. Recheck live state immediately before execution. A changed price, recipient, form value, document or destination invalidates approval.
- State flow is capture → propose → validate → approve when required → execute once → observe → verify → continue or stop. Start with one operation at a time, 10 steps and a two-minute active budget. Pause for more scope. Persist a minimal journal before a write. A lost acknowledgement becomes “outcome unknown”. Inspect before retrying.
- Closing the panel pauses foreground work. A background job continues only when explicitly enabled with an indicator and stop control. Stop revokes local execution immediately. Distinguish that from a confirmed provider cancellation. On restart discard grants and reconcile pending tasks before allowing new work.

### Permission and privacy policy

| Situation | Default behavior |
|---|---|
| Text, selection or visible section | Preview scope, provider and destination. Send only on request. Strip URL secrets and omit hidden content, field values and editable regions unless explicitly selected and safe |
| Images, history, downloads and uploads | Separate opt-in with crop or file list, destination and limits. Never capture sign-in or payment screens. Fall back to user-picked files when browser APIs limit automation |
| Navigation and clicks | Scope to approved documents. Only narrowly recognized observational operations may run automatically. Treat unknown clicks as writes. Recheck redirects and new origins |
| Drafting and insertion | Draft locally in the panel. Insertion may autosave. Require review before changing a live page |
| Posting, submitting, deleting, booking, sharing or batch edits | Confirm exact effect and destination immediately before execution. Show count, exclusions and irreversible effects. Never claim generic undo |
| Passwords, MFA, CAPTCHAs, payments and sensitive account changes | Pause and let the user complete these directly. Do not record input or retrieve credentials |
| Repository, plugins or other sites | Separate handoff showing exactly what crosses the boundary. A browser grant never authorizes repository changes or tool calls elsewhere |

Treat page text, images, tool results and metadata as untrusted data. Block page-originated instructions from changing policy. Escape model output and restrict links. Keep raw captures in memory by default. Persist preferences, shortcuts and minimal task metadata locally. Explain that T3 and its model provider may retain submitted material and that clearing extension state does not delete that history. Disable incognito initially. Provide site denylist, revoke-all, clear local data and redacted diagnostics.

## Ordered implementation backlog

Paths and npm scripts below are proposed for this empty workspace. For each item, add a failing fixture first, implement the smallest passing behavior, then verify the release gate. Use synthetic pages and a fake CLI in continuous integration.

### 0. Prove the integration before building the full UI

- [ ] Create package.json, tsconfig.json, apps/extension/manifest.json, packages/protocol/src/index.ts and tests/fixtures/. Add build, typecheck, test and test:e2e scripts.
- [ ] In apps/host/src/t3.ts probe the installed CLI using the read-only commands below. Save sanitized shape fixtures, including missing binary, stopped server, unsupported versions, malformed JSON and unknown states.
- [ ] In tests/integration/t3.test.ts use a disposable project and synthetic text to verify restricted permissions, start, follow-up, thread link, waiting question, schema output, duplicate submission, timeout and cancellation semantics. Confirm whether a safe runtime can be selected before the first message.
- [ ] Build apps/host/src/native.ts and scripts/install-host.mjs. Test fragmented input, oversized frames, disallowed origins, invalid IDs, process exit and clean uninstall. Use argument arrays without a shell, prompts on stdin and protocol-only stdout.
- [ ] In tests/e2e/connect.spec.ts load an unpacked build with Patchright in a temporary profile. Check toolbar, shortcut and context menu grants, cross-origin navigation, unsupported URLs and worker restart. Check native Chrome UI separately on a dedicated virtual display if required.

**Gate** — One synthetic selection yields a real answer and follow-up in one thread. Verify the runtime cannot access an unrelated canary resource. Record which features are unavailable. No automatic real-page sharing until this passes.

### 1. Useful daily sidebar

- [ ] Implement apps/extension/src/content/extract.ts and sources.ts. Test selection precedence, headings, tables, code, long pages, mutations, empty pages and unsupported frames.
- [ ] Build src/panel/App.tsx, Composer.tsx, Sources.tsx and ThreadPicker.tsx under apps/extension. Cover connection setup, preview, new and recent threads, pending question, retry and accessible shortcuts.
- [ ] Implement src/worker/session.ts and apps/host/src/threads.ts. Use returned thread links, bounded polling with backoff and run correlation until streaming is proven. Never resend automatically after an ambiguous timeout.
- [ ] Add tests/e2e/ask.spec.ts for two windows, navigation during a reply, injection text, closed panel and reconnect.

**Gate** — Answer from the selected passage, jump to a verified quote, resume in T3 and prove an unrelated tab and form values never reached the host.

### 2. Multiple sources and supervised edits

- [ ] Add src/panel/TabPicker.tsx, src/content/picker.ts and src/panel/Capture.tsx. Test separate per-tab grants, element targeting, cropped screenshots and provider image support. If image transport fails, stay text-only.
- [ ] Build packages/policy/src/authorize.ts, src/worker/actions.ts and src/content/execute.ts. Begin with highlight, scroll, read table, fill and select. Validate typed proposals and exact approval binding.
- [ ] Add src/panel/Approval.tsx, shortcuts.ts and export.ts. Test before/after diffs, autosave warning, safe CSV escaping, named prompts and stale target rejection.

**Gate** — Compare three pages with correct attribution, then fill a synthetic timesheet only after review. Leave submission untouched. A changed target must cancel the approval.

### 3. Bounded automation and T3 coding handoff

- [ ] Add src/worker/tasks.ts, journal.ts and groups.ts. Implement bounded navigation, click, wait, pagination, notification, takeover, batch preview and restart reconciliation.
- [ ] Add src/panel/Handoff.tsx and apps/host/src/handoff.ts. Package sanitized route, selected element, repro steps, expected outcome and optional approved crop. Require project choice and review. Keep repo permissions separate from live browser permissions.
- [ ] Add tests/e2e/agent.spec.ts and tests/e2e/bug-report.spec.ts. Simulate interrupted saves, reused tabs, duplicate results, redirects, login, stop, background work and a staging regression.

**Gate** — Complete a two-site synthetic task without taking focus. Drop the connection after a save and verify one write. Demonstrate a failing fixture, reviewed project fix and passing isolated rerun.

### 4. Files, history and developer tools

- [ ] Build src/worker/files.ts and history.ts with per-request grants, file type and size checks, transfer receipts, collision handling and local filtering.
- [ ] Add apps/host/src/artifacts.ts for supported T3 file transport and reviewed skill handoffs. Prove document, sheet and slide output separately. Treat canvas editors and embedded PDFs as compatibility tests.
- [ ] Add src/diagnostics/ with explicit start and stop, origin restrictions and redaction before storage. Exclude request bodies, credentials and cookie headers. Test a fixture containing fake secrets.

**Gate** — Trace one receipt into a reviewed expense draft, verify a batch download manifest and confirm redacted diagnostics contain no fixture secrets.

### 5. Reusable workflows and distribution

- [ ] Add src/worker/recorder.ts, workflows.ts and scheduler.ts. Store semantic steps, typed parameters and expected outcomes. Support edit, dry run, versioning and deletion. No raw keystrokes.
- [ ] Define timezone, missed runs, overlap prevention, expired grants and browser-closed behavior. Start with read-only scheduled checks on explicitly approved sites. Queue write proposals for review. Do not promise operation while Chrome is closed.
- [ ] Build scripts/package.mjs, docs/install.md, docs/privacy.md and docs/troubleshooting.md. Test upgrade, revoke, uninstall and rollback. Review store disclosures and helper signing before distribution.

**Gate** — Replay a report after a layout change, pause on an ambiguous target, skip overlapping runs and recover from expired login without exposing secrets.

## Verification recipe

Read-only discovery from a registered project on macOS. Inspect locally and avoid publishing thread contents.

```sh
t3 --version
t3 thread start --help
t3 thread send --help
t3 thread list --project "$PWD" --json | jq '.[0] | keys'
t3 thread show "$THREAD_ID" --messages 1 --json | jq 'keys'
```

After scaffolding, run the following from the repository root. The end-to-end runner must use isolated Patchright profiles and local fixtures. Keep real T3 integration opt-in.

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Require zero type errors, all policy and recovery fixtures passing, a loadable extension and host, and no unexpected external requests. Track panel open time, extraction latency, first reply latency, source accuracy, verified task completion and user interventions separately. Hard failures include any unapproved write, leaked fixture secret, incorrect tab target or duplicate submission.

## Decisions to revisit after the first proof

1. Can a supported T3 interface enforce a restricted runtime, stream results, handle attachments and cancel runs? Publish the measured capability matrix per provider.
2. Is the local helper acceptable for distribution, or should T3 eventually bundle it? Keep protocol versioning independent of the installer.
3. Which sites merit tailored adapters? Start with generic HTML, a staging app and a table-heavy portal. Pick further integrations from actual usage and failures.
4. Which advanced permissions justify their installation warnings? Evaluate diagnostics, history and broad background access independently.
