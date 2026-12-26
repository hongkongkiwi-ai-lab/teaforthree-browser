# Tea for Three 1.0 verification

The version describes the supervised Chrome extension. The [historical feature inventory](parity-0.6.md) also covers other products and deployment models. These are the acceptance checks for this build.

| User outcome | Evidence | Remaining limits |
|---|---|---|
| Compare evidence from several tabs | The browser fixture uses two reports, reloads the sidebar, and checks the second page is sent only when requested. | The model decides when to ask for another source. Quotes require exact text. |
| Work in a bound tab | The listener test switches active tabs before opening a request and checks the original document is required. | Requires a local paired server, a listening thread, and review in Chrome. No cross-device tab discovery. |
| Take a reviewed action | The test pauses, resumes, approves one click and checks the refreshed report. A simulated interruption must block without another click. | Synthetic interactions may fail. Verification is local. The interruption test seeds the intermediate state rather than killing the Chrome process. |
| Select and edit content | A rectangle selects visible text from several elements and omits the private draft. A separate test replaces and restores a rich-text selection. | No multi-paragraph rich-text transactions or OCR. |
| Work with office and business records | Local fixtures exercise a matched record, two blank grid cells and document exports. Unit tests cover reconciliation, duplicate IDs and calendar escaping. | Live Salesforce, Google Workspace, Drive moves, CMS publishing, ticket saves, travel bookings and expenses have no end-to-end certification. Generic form and export tools cover only part of these workflows. |
| Schedule a report | A test advances the local alarm and checks the draft contains the expected evidence without a provider dispatch. | Chrome must be running. No unattended submissions or remote browser jobs. |
| Chat and voice | Tests run against a disposable T3 server with a fixture provider, two image attachments, saved conversation history, comparison restoration and a background task. Voice checks use synthetic audio. | Live model quality, actual microphone permissions, account-specific app authorization and all provider approval formats require separate validation. |
| Diagnose page issues | Fixture checks cover diagnostic output, accessibility indicators, a failed save and a regression rerun. Timed recording tests reject visible login fields and exercise preview, pause and removal with a stub pixel source. | No complete accessibility tree, full network trace, persistent debugger or live toolbar recording certification. |
| Recover and update | Package verification runs against extracted files, compares them with the source tree and checks the ZIP digest before signing. | Browser variants, live profile upgrades, enterprise deployment and screen-reader combinations need independent checks. |

Run `npm run verify` with the local T3 CLI, Node.js, dependencies and Patchright Chromium available. The tests use temporary profiles. The release signing key stays outside the repository.
