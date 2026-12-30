# Tea for Three — Marketplace Listing Pack

Use this pack to create or update listings on Chrome Web Store, Microsoft Edge Add-ons, Firefox Add-ons (AMO), and Opera Add-ons.

## Core Metadata

- **Name:** `Tea for Three`
- **Short Name:** `Tea for Three`
- **Summary (Chrome/Edge <= 132 chars, currently 115 chars):**
  `Unofficial browser sidebar for local T3 Code: compare open tabs, cite exact quotes, and run reviewed browser tasks.`
- **Summary (Firefox AMO <= 250 chars, currently 162 chars):**
  `Unofficial browser sidebar for local T3 Code. Compare open tabs, cite exact quotes, run reviewed browser tasks, and work with local files — with zero telemetry.`
- **Category:** Productivity (Chrome/Edge/Opera) · Tabs / Productivity (Firefox AMO)
- **Language:** English
- **License:** MIT
- **Homepage URL:** `https://github.com/hongkongkiwi-browser/teaforthree-browser`
- **Support URL:** `https://github.com/hongkongkiwi-browser/teaforthree-browser/issues`
- **Privacy Policy URL:** `https://github.com/hongkongkiwi-browser/teaforthree-browser/blob/main/PRIVACY.md`

## Store Assets

All PNGs are opaque RGB (`hasAlpha: no`) except toolbar icons where alpha is allowed:

| Asset | File | Dimensions | Marketplaces |
| --- | --- | --- | --- |
| Extension icon | `extension/icon128.png` | 128 × 128 | Chrome, Edge, Firefox, Opera |
| Edge store logo | `docs/store/edge-logo-300.png` | 300 × 300 | Edge Add-ons |
| Small promo tile | `docs/store/tile.png` | 440 × 280 | Chrome, Edge |
| Marquee promo tile | `docs/store/marquee.png` | 1400 × 560 | Chrome, Edge |
| Screenshot 1 — Pairing | `docs/store/connect.png` | 1280 × 800 | Chrome, Edge, Firefox, Opera |
| Screenshot 2 — Sidebar home | `docs/store/home.png` | 1280 × 800 | Chrome, Edge, Firefox, Opera |
| Screenshot 3 — Review & diff | `docs/store/review.png` | 1280 × 800 | Chrome, Edge, Firefox, Opera |

## Description

Ask in your own words. Try "Find marketing jobs in London" or "Mark this email as important." Check the search or Gmail conversation before confirming.

Connect T3 Code on your computer to ask questions about selected text, compare several open tabs, or dictate a request. Check the excerpts you share. Review proposed browser actions and pause a task to take over. Apps and speech models depend on your T3 setup.

Tea for Three is an independent extension, unaffiliated with T3 Tools, Inc. The desktop T3 server is required for chat, voice transcription and connected apps. The quick search and Gmail shortcuts work without pairing. Your connection is local to this computer and uses the models configured in T3.

### Highlights

- **Local T3 sidebar:** Pair with `t3 pair --scope orchestration:read --scope orchestration:operate --label TeaForThree` on loopback (`127.0.0.1` / `localhost`).
- **Multi-tab comparison & citations:** Attach up to five explicitly granted tabs, cite exact quotes with `[1]`–`[5]`, and jump straight to the highlighted passage on the live page.
- **Reviewed browser tasks:** Every click, fill, select, and navigation step is previewed and requires explicit approval before running. Pause or take over anytime.
- **Built-in slash commands & skills:** Use `/summarize`, `/explain`, `/translate`, `/extract`, `/compare`, `/plan`, `/tasks`, `/skills`, or custom saved skills.
- **Zero telemetry:** No analytics, no ads, no third-party tracking servers.

## Single Purpose Statement

Tea for Three provides a browser sidebar for local T3 Code so users can explicitly share selected page excerpts, compare open tabs, and run user-reviewed browser tasks on sites they grant access to.

## Permission Justifications

### Required Permissions

- `activeTab`: Reads text, selected excerpts, or visible controls from the current tab only when the user invokes Tea for Three on that tab.
- `scripting`: Injects isolated-world scripts into user-granted tabs to extract readable text, highlight cited quotes, and execute approved browser actions (click, fill, select, scroll).
- `sidePanel` *(Chromium)* / `sidebar_action` *(Firefox)*: Renders the Tea for Three sidebar alongside web pages.
- `contextMenus`: Adds right-click actions ("Ask Tea", "Explain", "Translate", "Rewrite", "Draft reply", "Read aloud") for selected text.
- `alarms`: Drives user-configured local page watches, scheduled reports, and supervised task polling while the sidebar is closed.
- `storage`: Persists local pairing metadata, user preferences, saved skills, schedules, and task history in browser storage.

### Optional Permissions (Requested Only on User Action)

- `tabs`: Requested only when the user opts into listing all open tab titles in the multi-tab planner or using history/tab comparison workflows.
- `tabGroups`: Requested only when the user enables organizing task tabs into a dedicated browser tab group.
- `history`: Requested only when the user runs the explicit History search tool.
- `downloads`: Requested only when the user exports reports, CSV/ODS tables, ICS calendar files, or demo GIFs.
- `notifications`: Requested only when the user enables completion/approval alerts for background tasks or page watches.
- `nativeMessaging`: Optional local bridge permission for desktop T3 integration when enabled.
- `optional_host_permissions` (`http://*/*`, `https://*/*`): Requested per-origin only when the user grants a site for multi-tab comparison, scheduled watches, or reviewed actions.
- `host_permissions` (`http://127.0.0.1/*`, `http://localhost/*`): Required solely to communicate with the user's local T3 Code server on loopback.

## Data Usage & Privacy Disclosures

- **Data collected by developer:** None. Zero telemetry, zero analytics, zero ad networks.
- **User data transmitted:** Only text, excerpts, or screenshots explicitly attached by the user are sent to their own local T3 Code server (`127.0.0.1` / `localhost`).
- **Firefox AMO `data_collection_permissions`:** Declared in `manifest.json` (`authenticationInfo`, `browsingActivity`, `personalCommunications`, `personallyIdentifyingInfo`, `websiteContent`, `websiteActivity`) because user-selected page excerpts and connected T3 sessions can contain those classes of content when the user explicitly shares them with their local T3 server.

## Reviewer Testing Instructions

1. Install the store package (`teaforthree-<version>-store.zip` for Chrome/Edge/Opera or `teaforthree-<version>-firefox.zip` for Firefox).
2. Open any public web article (for example `https://example.com`) and click the Tea for Three toolbar icon to open the sidebar.
3. No paid account or cloud service is required to verify offline features:
   - Use **More ideas** or type `"Compare prices for headphones"` to test the local quick-search shortcut (opens a reviewed search prompt without pairing).
   - Open the **Setup** view to inspect the local loopback pairing flow (`t3 pair --scope orchestration:read --scope orchestration:operate --label TeaForThree`).
4. To test full T3 chat and supervised browser tasks, run a local T3 Code server on the same machine, run the pairing command above, paste the pairing URL into the sidebar, grant a tab via the toolbar icon, and submit a question or reviewed task.
5. **Source code / build note (AMO):** The extension uses plain ES modules with no bundler or minifier. The only vendored third-party libraries are unmodified `pdfjs-dist` (`extension/pdf/`) and `gifenc` (`extension/studio/gifenc.js`), both documented with exact upstream versions and licenses in `docs/parity-1.1.md` and `extension/pdf/LICENSE`.
