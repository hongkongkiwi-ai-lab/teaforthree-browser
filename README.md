![Chromium  /  T3 Code · Tab comparison](.github/readme.svg)

# Tea for Three

**Compare open tabs and ask questions about a page from a Chromium side panel connected to T3 Code.**

[Install](#install-with-extainium) · [Pair on macOS](#install-unpacked-and-pair-on-macos) · [First task](#start-with-an-everyday-task) · [Privacy](#boundaries-and-troubleshooting)

Try opening two product pages and asking Tea to compare their prices, shipping terms and return windows. Select only the tabs you want to share and review the proposed task before it runs.

**Unofficial. This independent extension is compatible with T3 Code. It is not affiliated with, maintained by or endorsed by T3 Tools, Inc.**

<img src="docs/sidebar.png" width="300" alt="Tea for Three open in the test project, showing page and comparison prompts" align="right">

A standalone Chrome side panel for the T3 Code server running on this computer. Version 1.4.2 targets T3 Code v0.1.18 and orchestration protocol 2. No companion, browser debugging port, fork or separate API key is required. For chat and summaries, T3 must be running and configured with a working model provider. Normal provider usage and charges apply.

## New in 1.4

The sidebar opens with three suggested tasks and one message box. Use **+** for tools and attachments, **…** for workspace and settings, and **More actions** under a reply for branching and retries. If T3 is unavailable, Tea shows how to reconnect and keeps chat controls hidden.

## Chat and workspace features

Search across conversations, save answers and start a supervised branch with selected evidence. Interactive boards keep shortlist progress across edits. Send a reviewed checkpoint to resume in another paired profile, or enable the optional local bridge for shared widget updates. See [chat](docs/chat.md) and [Workspace](docs/workspace.md) for setup and privacy controls.

## Browser workflows

Start with `@Chrome` or `@browser`. Filter tabs, choose a group, include same-origin frame text and limit the task by time, action type and site. Read a local PDF under **Tasks → Page ideas**. **Tasks → Schedules** can collect several local reports or send changes in selected numeric values to T3 after separate approval. See [tested workflows and limits](docs/browser-parity-1.1.md).

## Supervised browser tasks

Type **@browser Compare these open reports** or open **Tasks → New task**. Choose the tabs, check the exact text and approve a turn budget. Tea can keep working with the sidebar closed. **Alt+Shift+P** pauses browser tasks in this window.

See the [task guide](docs/tasks.md) for the T3 bridge, skills, live context, schedules, business tools, privacy and compatibility limits. See [what was tested](docs/verification-1.0.md) for details.

## Chat and widgets

Use **Job shortlist**, **Compare widget**, **Interactive plan**, **Timeline** or **Flashcards** in the composer. See [chat and widgets](docs/chat.md) for the LinkedIn workflow, returning to the original T3 conversation, local draft recovery and the shared HTML renderer.

### Compare options in chat

Choose **Auto → Compare widget** in the message box, then ask a question such as “Compare these plans by monthly cost and storage.” Select a metric, change the sort order or select an option to see its trade-offs and source. **View table** shows all rows. **Add to draft** appends the suggested question and switches to T3 chat for review. Nothing sends until you send it.

Tea recognizes up to eight compatible Markdown tables in a completed reply, including past replies. Use outer pipes, a header, a dashed separator, 2–20 rows and 2–8 columns. The first column names the options. Consistent nonnegative numeric columns become bar charts. Unknown or mixed units stay as text. HTTPS links are model-provided and may be inaccurate. Copy, read aloud and exports retain the original answer.

Without attachments, Compare widget also asks the T3 agent to create an interactive HTML view if its rendering tools are available. For shared choices and cross-device snapshots see [Workspace](docs/workspace.md). Page extracts and images request a table only. Tea never runs agent-generated HTML. A reply without a compatible table stays as regular text.

## Find your way around

- **+** opens screenshots, saved prompts, connected apps, page tools and browser tasks. **Tab** attaches a page or selection for review.
- **Auto** recognizes quick tasks and sends other requests to T3. Select it to change the reply format or send everything to T3 chat.
- **…** opens conversation search, refresh, Workspace, schedules and account settings. Click the connection badge to go directly to account settings.

## Start with an everyday task

Open the teacup, pair with T3 Code and select a project. Type a request or choose a task. Open **More ideas** for searches, shopping, trips and Gmail. The input recognizes a limited set of English requests. Use the named buttons if your phrasing is unfamiliar.

- **“Find design jobs in London.”** Check the role and location, then choose **Search LinkedIn**. Sign in on the site yourself if needed. With T3 connected, click the teacup on the results page and choose **Review results**. Edit the visible text before asking for a shortlist. You decide whether to apply.
- **“Can you mark this email as important?”** Open one conversation in Gmail on the web, then click the teacup on that tab. Check the subject before you confirm. Tea looks for an English importance control and checks its state afterward. It never substitutes a star, sends a reply or shares the message body with T3. If Gmail hides the marker or the layout differs, use Gmail’s own controls.
- **“Compare prices for headphones”** or **“Plan a trip to Kyoto.”** Edit the terms before opening Google Shopping or Google Search. When connected, choose **Ask T3 instead** to send your original question to the selected chat.
- **“Explain this page.”** After pairing, open the page, click the teacup, and choose **Explain this page**. Check the attached excerpt and send it when ready.

## Work with several tabs

Ask “Compare these tabs” or choose **Choose tabs**. Select pages and review the plan before sharing. Check the activity log and proposed steps in **Tasks**. **Pause** suspends browser steps while a T3 turn may finish. **Take over** stops the task and switches to the task tab if its address still matches. Check for changes already in progress.

Open a source below a response to see when Tea captured it. With the original page active, choose **Compare with current tab** to see added and removed lines. For a selection, select the passage again first. The comparison covers captured text only and ignores line order and duplicate counts. The site and path must match. Check the account and filters yourself. **Use updated text in draft** keeps the earlier conversation intact.

## Talk to Tea and use connected apps

After pairing, select the microphone and choose **Start recording**. Allow the microphone when prompted. Choose **Finish recording**, correct the transcript, then **Insert in draft**. You still choose when to send. Hold **Alt+Shift+V** (Option+Shift+V on Mac) with the panel focused to record until release. Cancel, close or hide the panel to stop recording. A recording lasts up to two minutes. On compatible T3 servers, microphone audio streams to the paired server and provisional words can change as you speak. Some models return text only when you finish. Tea tries one reconnect during recording and can transcribe the whole recording on the same server after a dropped connection. Cancel discards provisional words. If transcription fails after a preview, check the incomplete text before using it.

**Audio files and voice settings** accepts browser-decodable recordings up to 50 MB and ten minutes. File selection starts local transcription. You can save the transcript as text or prepare a summary request. Audio is processed by the paired local T3 server. Tea keeps no recording history. Set up a local speech model under T3 Settings → Voice. Language support, detection and translation depend on that model. Sending text to chat shares it with T3 and its provider.

Choose **Read aloud** below a reply or read a page selection from voice settings. Playback tries local T3 Kokoro and falls back to an installed local system voice if available. You can adjust speed, pause, skip phrases or stop. **Read the next reply** is opt-in for one sent message while the panel stays visible and focused.

Use **T3 chat & tools** to send typed or dictated requests directly to the selected T3 thread, even when a browser shortcut matches. For example, ask “Check my calendar for free time tomorrow and draft an email offering two slots. Wait for me before sending.” Choose **+ → Connected apps** or **More ideas → What apps can I use?** for a searchable list of T3’s MCP servers and skills. **Enabled** describes tool access. **Signed in** reports the gateway’s account status. Unknown status means Tea could not verify it. **Use in draft** prepares a request. Check the destination before sending, especially when browser and T3 accounts differ. Configure apps and review approval requests in T3. Access depends on the thread, provider and permissions. Leave page extracts off when requesting tool use because ordinary extracts ask the agent to answer from those sources only.

## Browser support and installation

| Browser | Package | Channel |
| --- | --- | --- |
| **Ungoogled Chromium** | Signed CRX3 via [Extainium](https://github.com/hongkongkiwi-browser/extainium) (`teaforthree-browser.crx`) | GitHub Releases (auto-updates) |
| **Chrome, Brave, Edge, Opera, Vivaldi, Arc** | Store ZIP (`teaforthree-*-store.zip`) or unpacked `extension/` | Chrome Web Store / Edge Add-ons / Manual |
| **Firefox, LibreWolf, Zen, Floorp, Waterfox** | Firefox XPI (`teaforthree-*-firefox.xpi`) or ZIP (`teaforthree-*-firefox.zip`, Firefox 153+) | Mozilla Add-ons (AMO) / Manual |

## Install with Extainium

On desktop ungoogled Chromium, open [Extainium](https://github.com/hongkongkiwi-browser/extainium) and add `hongkongkiwi-browser/teaforthree-browser`. Select **teaforthree-browser.crx**, choose **Add to Extainium**, then install and approve the Chromium prompt. Use the CRX for a stable extension ID across releases.

- [Signed extension](https://github.com/hongkongkiwi-browser/teaforthree-browser/releases/latest/download/teaforthree-browser.crx)
- Expected ID is `gkgdpjkpniggjcpbmainkaifljdpcebp`.
- If Chromium downloads the file without offering installation, follow Extainium's desktop setup instructions.
- Continue with step 3 below.

## Install on Firefox and Gecko browsers

Download `teaforthree-1.4.2-firefox.xpi` from [GitHub Releases](https://github.com/hongkongkiwi-browser/teaforthree-browser/releases), then open `about:addons` → gear icon → **Install Add-on From File** (or `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** for unsigned local builds).

## Install unpacked and pair on macOS

1. Unzip the local `teaforthree-1.4.2.zip` into a permanent folder. Alternatively use the [extension](extension/) directory directly. Chrome needs that folder to stay in place.
2. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`.
3. Pin **Tea for Three** in the Extensions menu. Open an ordinary web page and click the green teacup icon.
4. With T3 Code running, run this command in Terminal.

```sh
t3 pair --scope orchestration:read --scope orchestration:operate --label TeaForThree
```

5. Optionally check **Remember this browser** first. Paste the full **Pairing URL** or the output of the pairing command into the field. Pasting connects automatically. If T3 prints a private IPv4 address, Tea uses the same port on 127.0.0.1. Run the command on the same computer as your browser. Use only the output of your own T3 instance and treat it like a password.
6. Select a project. In a new conversation, expand the model name to check or change the provider and model. Tea for Three suggests values from project defaults or recent threads. If the model field is empty, enter the model ID configured in T3.

## Accounts

One connection opens straight into your project. For another connection, open **Account settings → Add account**, give it a name such as Work, and paste a fresh pairing link from that T3 environment. A switcher appears above the project list when you have more than one account. Settings lets you rename, remember or disconnect the selected account. If T3 is offline, try **Retry** after restarting it. Choose **Reconnect** to pair again without deleting the account. Switching clears unsent context after confirmation and leaves any running T3 work on its original server.

An account here is a separately paired local T3 session. You can use different local server ports. Pairing twice with one environment does not create separate T3 identities or change provider subscriptions. Both connections see whatever their server grants. Remote cloud sign-in is not supported.

The default session ends on browser restart, extension reload or expiry. Remembering an account stores a bearer token in the Chrome profile, outside Chrome Sync, until disconnected or expired. Anyone with access to that profile could operate its T3 threads. Use only on a trusted device. Saved prompts are local to a connection. Disconnect removes its token and prompts from Chrome. To invalidate a token on the server, revoke the client in T3. Disconnecting leaves T3 conversations intact.

## Try it

- **Ask about text.** Select a passage and right-click **Tea for Three** and choose **Ask Tea**, **Explain**, **Translate**, **Rewrite**, **Draft reply** or **Read aloud**, or click **Tab** to capture a selection or visible page text. Try “Explain the main claim and quote its supporting evidence.” Review the attachment before sending. Enter sends and Shift+Enter adds a line.
- **Compare pages.** Click the toolbar icon on each additional tab to grant access, then **Tab**. Attach up to five tabs. Ask “Compare these options, cite each source and mark missing prices.” Page captures apply to one message. Previous messages remain in the T3 thread.
- **Point out a bug.** Use the image button to capture the visible tab or choose an image. Drag to crop and review it. Describe what you expected. For project work, follow up in the thread using **Open in T3**.
- **Review a browser step.** Turn on **+ → Include tab controls** before attaching a page with no selection. Ask “Highlight the export button.” A supported proposal offers **Review** and then **Apply**. Return to the original tab first. Reattach after navigation or changes. Clicks can submit forms and typing can autosave.
- **Resume work.** Use the conversation dropdown or choose **New conversation** in the header. Use **+ → Saved prompts** to save prompts and type **/** to insert one. Use **Stop** to request a T3 run interruption. Respond to provider approvals and questions in T3.

## New in 0.6.0

- **Watch one element.** Click **Pick**, select text on a secure page, then choose **Watch this text**. Pick a one, five or fifteen minute interval. The original tab must stay open. Tea compares a local digest in the same document for up to an hour, without refreshing, sending text to T3 or repeating a browser action. A change, lost grant, password field, expired login or navigation ends the watch at the next check. Avoid private pages. The session record contains the address, selector, digest, timestamps and status. URLs with credentials, queries or fragments are excluded. Manage up to ten under **Tools → Page watches**. Enable notifications in **Site access**. Checks depend on Chrome being awake.
- **Rehearse a workflow.** Choose a recorded workflow, then **Edit version** to rename, reorder, remove or relabel steps and add expected final text. Save up to 25 versions. **Dry run** checks each target against the current page without interacting. Later targets can be unavailable until earlier steps run. Reviewed replay lasts up to ten minutes and 20 steps. After an interruption, check **Recent activity** before restarting. Tea keeps the 60 most recent workflow events per connection with origin, step, version and outcome. No automatic retries. Clear or export records there.
- **Transfer website files.** Under **Tools → Website files**, choose one visible labeled file input and a local file, check the signed-in account and approve. A site can upload immediately. Tea checks the file field and cannot confirm server acceptance. Downloads handle up to ten visible same-origin file links per batch without query strings, fragments or redirects. Each file is limited to 4 MB. Supported types are PDF, PNG, JPEG, WebP, CSV, TSV, Markdown and plain text. Only download trusted files. Chrome’s optional downloads permission covers your download history and can be revoked in **Site access**. Cancel remaining items during a batch. Completed files remain on disk. The latest receipt includes filenames and origins until cleared. Review it before retrying.
- **Export editable copies.** Use **Files and exports → Make document** or **Make slides** after a reply. Edit the draft and save an OpenDocument text file (ODT) or presentation (ODP). Review layout in your editor. **Tables → CSV → Make spreadsheet** creates an ODS workbook. Preview an optional numeric SUM range. Other cells stay plain text, including formula-like strings. These are local exports. Tea does not edit cloud files in place.
- **Managed profiles.** The [managed storage schema](extension/managed.json) accepts exact blocked origins and switches for read-only page interaction, website transfers, diagnostics and schedules. These controls apply to Tea’s page tools and scheduler. They do not restrict other extensions, existing files or independent T3 provider tools.

### Developer tools added in 0.5.0

Mask private regions in screenshots and demo frames before saving or attaching. **Stop and clear** detaches the diagnostic monitor. Some common secret patterns are filtered. Inspect error messages and page headings before sharing. After **Fix in T3**, use **Check my fix** for the text comparison, an editable before-and-after report and a downloadable Patchright assertion. The test uses a fresh profile. Recorded text fields in exported tests read synthetic values from environment variables such as `TEA_FIELD_1`. Review the target and actions before running a test. Page changes between review and execution can now invalidate approval even if the button label stays the same.

## Browser tools in 0.6.0

Click the teacup on a web page. Open **+** and choose the domain to review the full page. **Pick** inspects the next element you click. **Tools** opens the remaining controls.

- **Read and compare** extracts up to 200,000 characters from the loaded page or article. Choose a section, redact the text, then attach it. Save a local baseline to compare added and removed lines. Reordering and repeated lines are ignored. **Tables** exports HTML tables as CSV and turns up to 40 labeled numeric rows into an offline HTML chart.
- **Choose tabs** lets you attach up to five tabs, group tabs, review duplicates or open a background tab in your current Chrome profile. Duplicate URLs can contain different unsaved drafts. Reopening only restores the URL.
- **Inspect element** reports layout and styles. Try a temporary change for 30 seconds or undo it. **Draft bug report** prepares a message for the selected T3 project. **Diagnostics** samples resource timing, available status codes, page structure and observable error events. Opt in to watch console errors and failed fetch or XHR status for 60 seconds. It cannot retrieve a complete DevTools console or network log. Review the report for private details. **Fix in T3** combines evidence with an expected text check. After loading the change on the original tab, choose **Tools → Check my fix** to see if the selected element contains that text. This check lasts only while the panel stays open.
- **Prepare form** previews local field updates. Pages may autosave. Review each value and never enter secrets. After applying a T3 action, choose **Review updated page and continue** to bring fresh context back to the same conversation. Each message and action needs your approval.
- **Record or replay** records up to 20 labeled clicks for two minutes in one document. Choose **Record clicks and field names** to include ordinary standalone text and search fields. Only labels and field types are saved. Supply fresh values during replay. Form controls are excluded. Use the on-page **Pause** and **Take over** controls to pause or end replay. Review the labels and paths before saving. Replay checks the target and asks for each click and its outcome. Exported Patchright drafts can trigger real actions when run. Review the script and add assertions before using it in a test environment.
- **Demo GIF** assembles up to 12 manually captured or timed frames in memory using [gifenc 1.0.3](extension/studio/gifenc-LICENSE.md). **Files and exports** loads a reviewed text excerpt or saves the latest rendered answer as Markdown, an HTML document or an editable slide draft for offline HTML export.
- **Site access** lets you block page access, allow reading only or review individual changes per hostname across connections. It also manages optional Chrome permissions. Tab titles, tab grouping, history search, schedule notifications and persistent access to individual websites are opt-in. History access covers the full profile even though searches cover seven days. Chrome grants apply across connections. Notifications report submission or delivery trouble. Check T3 for results.
- Baselines and recordings are scoped to the current connection and follow its storage lifetime. Clear them under **Site access**. Disconnecting removes both. Files, exports, screenshots and existing T3 messages may contain private information.

## Sources, shortcuts and schedules

- Type **@** after attaching tabs. Filter by title or site, use the arrow keys, then press Enter or Tab to insert a numbered reference. Escape dismisses suggestions. Reattaching the same tab replaces its extract in place. Removing a source can renumber bracketed references after confirmation.
- Open **Attached sources** on a previous message or select a source below its answer. These are snapshots from that turn, including after the tab closes. T3 must still return the original message. A snapshot cannot authorize another action.
- Write a reusable prompt, click **+ → Saved prompts** and give it a unique name. Type **/name** to insert it at the cursor. Old saved prompts receive numbered names. **Investigate a bug** starts a report with expected behavior, observed behavior and reproduction steps.
- With the panel visible, **Alt+Shift+X** (Option+Shift+X on Mac) opens the stop confirmation for the current run. If the shortcut is unavailable, set it in Chrome’s extension shortcuts. Tea checks the run again before interrupting. Wait for the final T3 status.
- After Apply, Tea checks the field value or reports a change in the clicked control or URL. A change alone cannot confirm a submission. Verify the result on the page, particularly after navigation.

### Hands-free Live Voice mode

Live Voice mode is disabled and hidden by default. Open **Voice → Audio files and voice settings** and check **Enable Live Voice mode** to show the **Live** button (**Alt+Shift+L**). Live mode supplements T3's built-in voice panel using T3's existing local `/ws/voice`, `/api/voice/transcribe`, and `/api/voice/synthesis/local/stream` endpoints with a 320ms `AudioWorklet` pre-roll buffer, adaptive noise-floor VAD, streaming sentence-by-sentence playback (with automatic system voice fallback), and barge-in interruption (**Skip**, **Mute**, **End**, or **Esc**).

### Schedule a T3 task

Write a text-only draft and choose **… → Schedules**. Review the account, project, provider, model and prompt. Choose a future local time, optionally repeat daily and click **Schedule prompt**. The draft stays in place. Each occurrence starts a fresh approval-required conversation. The agent can use tools, spend provider credits and wait for approval. Tea does not automatically attach tabs, capture screenshots or apply browser actions. The new Chrome permission is `alarms`.

Schedules follow the connection’s storage lifetime. Remembered schedules store the prompt locally. Session schedules end with the browser session. Chrome can delay alarms while asleep or closed. When Chrome resumes, Tea attempts one missed occurrence. T3 must be reachable with a valid connection. A failed delivery or unresolved previous run pauses repetition. Check the latest thread before scheduling again.

Open **Schedules** again for submission status, the latest thread link and cancellation. Cancellation prevents future submissions. Interrupt active tasks separately. Remove all schedules and records before changing remembered access. Disconnecting clears this account’s schedules.

## Boundaries and troubleshooting

- The extension uses T3's local token exchange, authenticated HTTP snapshots and ticketed WebSocket commands. It only requests orchestration read and operate scopes, which still allow access across projects and threads. No extra HTTP server is installed. T3 updates can change the protocol.
- Page and image attachments require manual review and an approval-required thread. This mode still permits some agent tools. A prompt telling the agent to ignore page instructions cannot enforce isolation. Only share trusted content and check the destination. Avoid secrets, login screens, private forms and sensitive accounts. Submitted data can be retained by T3 and its provider.
- Page text extraction excludes ordinary form values and strips URL queries and fragments. It can still include sensitive text, titles, paths and control labels. Screenshots contain visible pixels. Saved prompts persist locally. History search and temporary background watches are opt-in.
- If a page cannot be attached, click the toolbar icon on that tab again. Internal Chrome pages, some protected sites, nested frames, closed shadow roots, canvas editors and PDF viewers may be inaccessible. Text capture is limited to 16,000 characters per page. Image upload supports one image per message, up to 10 MB after conversion.
- Actions depend on the model returning a valid proposal for a visible control. A changed or expired target requires fresh context. Site event handlers may reject simulated clicks or fills. Check the page before retrying. If message delivery is uncertain, refresh the thread first.
- This release handles one reviewed browser step at a time. It does not expose a browser profile to other agents, run unattended page actions or support remote T3 Connect servers. See the [roadmap](PLAN.md) and [use cases](docs/use-cases.md).

[Browser feature review and release priorities](docs/browser-feature-audit.md) covers 70 capabilities, including a test target for each of the 64 original scenarios.

## Development and verification

No build step is needed to load the extension. For development use Node.js 24, npm, zip, unzip and the macOS T3 desktop CLI.

```sh
npm ci
npx patchright install chromium
npm run verify
```

The verifier creates the ZIP, extracts it to a temporary folder, runs unit tests and loads the packaged extension into isolated headless Chromium. The browser suite uses local HTML and a simulated server. The integration suite starts a disposable T3 server on a temporary loopback port, with a temporary home and a deterministic local provider. It exercises pairing, an image upload, two turns, restored source previews and an alarm-triggered task in a separate thread. Tests open the panel document directly. The suite also checks partial transfers, background watch alarms, a failing and corrected fixture and generated OpenDocument packages. Chrome toolbar gestures, native permission dialogs, native side-panel placement and responses from a paid model are outside this check.


## Releases and licensing

Run `npm run sign` with the original private key pointed to by `SIGNING_KEY` outside the repository. Each release includes a signed CRX3, unpacked ZIP, updates.xml and SHA256SUMS. Forks should configure their own update URL and use their own key.

[MIT](LICENSE) covers this project's code and artwork. T3 Code is a trademark of T3 Tools, Inc. See the upstream [trademark policy](https://github.com/pingdotgg/t3code/blob/main/TRADEMARK.md).
