<img src="docs/cup.svg" width="64" alt="">

# Tea for Three

**Unofficial. This independent extension is compatible with T3 Code. It is not affiliated with, maintained by or endorsed by T3 Tools, Inc.**

<img src="docs/sidebar.png" width="300" alt="Tea for Three open in the test project, showing page and comparison prompts" align="right">

A standalone Chrome side panel for the T3 Code server running on this computer. Version 0.2.0 targets T3 Code v0.1.18 and orchestration protocol 2. No companion, browser debugging port, fork or separate API key is required. T3 must be running and configured with a working model provider. Normal provider usage and charges apply.

## Install with Extainium

On desktop ungoogled Chromium, open [Extainium](https://github.com/hongkongkiwi-browser/extainium) and add `hongkongkiwi-ai-lab/teaforthree-browser`. Select **teaforthree-browser.crx**, choose **Add to Extainium**, then install and approve the Chromium prompt. Use the CRX for a stable extension ID across releases.

- [Signed extension](https://github.com/hongkongkiwi-ai-lab/teaforthree-browser/releases/latest/download/teaforthree-browser.crx)
- Expected ID is `gkgdpjkpniggjcpbmainkaifljdpcebp`.
- If Chromium downloads the file without offering installation, follow Extainium's desktop setup instructions.
- Continue with step 3 below.

## Install unpacked and pair on macOS

1. Unzip [teaforthree-0.2.0.zip](https://github.com/hongkongkiwi-ai-lab/teaforthree-browser/releases/download/v0.2.0/teaforthree-0.2.0.zip) into a permanent folder. Alternatively use the [extension](extension/) directory directly. Chrome needs that folder to stay in place.
2. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`.
3. Pin **Tea for Three** in the Extensions menu. Open an ordinary web page and click the green teacup icon.
4. With T3 Code running, run this command in Terminal.

```sh
t3 pair --scope orchestration:read --scope orchestration:operate --label TeaForThree
```

5. Optionally check **Remember this browser** first. Paste the full **Pairing URL** or the output of the pairing command into the field. Pasting connects immediately. Use only the output of your own T3 instance and treat it like a password.
6. Select a project and check the provider and model. Tea for Three suggests values from project defaults or recent threads. If the model field is empty, enter the model ID configured in T3.

## Accounts

One connection opens straight into your project. For another connection, open **Settings → Add account**, give it a name such as Work, and paste a fresh pairing link from that T3 environment. A switcher appears above the project list when you have more than one account. Settings lets you rename, remember or disconnect the selected account. Switching clears unsent context after confirmation and leaves any running T3 work on its original server.

An account here is a separately paired local T3 session. You can use different local server ports. Pairing twice with one environment does not create separate T3 identities or change provider subscriptions. Both connections see whatever their server grants. Remote cloud sign-in is not supported.

The default session ends on browser restart, extension reload or expiry. Remembering an account stores a bearer token in the Chrome profile, outside Chrome Sync, until disconnected or expired. Anyone with access to that profile could operate its T3 threads. Use only on a trusted device. Saved prompts are local to a connection. Disconnect removes its token and prompts from Chrome. To invalidate a token on the server, revoke the client in T3. Disconnecting leaves T3 conversations intact.

## Try it

- **Ask about text.** Select a passage and right-click **Ask T3 about selection**, or click **＋ Tab** to capture a selection or visible page text. Try “Explain the main claim and quote its supporting evidence.” Review the attachment before sending. Enter sends and Shift+Enter adds a line.
- **Compare pages.** Click the toolbar icon on each additional tab to grant access, then **＋ Tab**. Attach up to five tabs. Ask “Compare these options, cite each source and mark missing prices.” Page captures apply to one message. Previous messages remain in the T3 thread.
- **Point out a bug.** Use the image button to capture the visible tab or choose an image. Drag to crop and review it. Describe what you expected. For project work, follow up in the thread using **Open in T3**.
- **Review a browser step.** Turn on **Controls** before attaching a page with no selection. Ask “Highlight the export button.” A supported proposal offers **Review** and then **Apply**. Return to the original tab first. Reattach after navigation or changes. Clicks can submit forms and typing can autosave.
- **Resume work.** Use the conversation dropdown or start a new thread with **＋**. Save reusable prompts with **/**. Use **Stop** to request a T3 run interruption. Respond to provider approvals and questions in T3.

## Boundaries and troubleshooting

- The extension uses T3's local token exchange, authenticated HTTP snapshots and ticketed WebSocket commands. It only requests orchestration read and operate scopes, which still allow access across projects and threads. No extra HTTP server is installed. T3 updates can change the protocol.
- Page and image attachments require manual review and an approval-required thread. This mode still permits some agent tools. A prompt telling the agent to ignore page instructions cannot enforce isolation. Only share trusted content and check the destination. Avoid secrets, login screens, private forms and sensitive accounts. Submitted data can be retained by T3 and its provider.
- Page text extraction excludes ordinary form values and strips URL queries and fragments. It can still include sensitive text, titles, paths and control labels. Screenshots contain visible pixels. Saved prompts persist locally. No continuous browsing history collection or background page monitoring.
- If a page cannot be attached, click the toolbar icon on that tab again. Internal Chrome pages, some protected sites, nested frames, closed shadow roots, canvas editors and PDF viewers may be inaccessible. Text capture is limited to 16,000 characters per page. Image upload supports one image per message, up to 10 MB after conversion.
- Actions depend on the model returning a valid proposal for a visible control. A changed or expired target requires fresh context. Site event handlers may reject simulated clicks or fills. Check the page before retrying. If message delivery is uncertain, refresh the thread first.
- This release handles one reviewed browser step at a time. It does not expose a browser profile to other agents, run unattended workflows, schedule tasks, or support remote T3 Connect servers. See the [roadmap](PLAN.md) and [use cases](docs/use-cases.md).

## Development and verification

No build step is needed to load the extension. For development use Node.js 24, npm, zip, unzip and the macOS T3 desktop CLI.

```sh
npm ci
npx patchright install chromium
npm run verify
```

The verifier creates the ZIP, extracts it to a temporary folder, runs unit tests and loads the packaged extension into isolated headless Chromium. The browser suite uses local HTML and a simulated server. The integration suite starts a disposable T3 server on loopback port 43874, with a temporary home and a deterministic local provider. It exercises pairing, an image upload, two turns and conversation restoration. Tests open the panel document directly. Chrome toolbar gestures, native side-panel placement and responses from a paid model are outside this check.


## Releases and licensing

Run `npm run sign` with the original private key pointed to by `SIGNING_KEY` outside the repository. Each release includes a signed CRX3, unpacked ZIP, updates.xml and SHA256SUMS. Forks should configure their own update URL and use their own key.

[MIT](LICENSE) covers this project's code and artwork. T3 Code is a trademark of T3 Tools, Inc. See the upstream [trademark policy](https://github.com/pingdotgg/t3code/blob/main/TRADEMARK.md).
