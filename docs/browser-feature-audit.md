# Tea for Three browser feature audit

This is the historical baseline. See the [0.4.0 tools guide](../README.md#browser-tools-in-040) for subsequent changes. The counts below apply only to the reviewed commit.

26 December 2026 · Extension 0.2.0 · Reviewed commit 4f36fe1 · Local T3 Code 0.1.18

**Verdict.** Tea for Three is useful for asking questions, comparing manually attached excerpts and reviewing a single proposed action. It cannot complete an unattended browser task. The biggest missing capability is observing the result of a step and deciding what can safely happen next. The first product improvement should be reliable page evidence. The first engineering requirement is trustworthy action boundaries.

**Coverage across 70 review items** — 5 have a narrowly tested path, 3 are present without adequate end-to-end verification, 26 are partial, 31 are missing and 5 are deliberate boundaries or separate product decisions. These counts describe a mixed capability inventory, not a percentage of either vendor’s features. All 64 scenarios have a primary acceptance gate. Run `node --test tests/coverage.test.js` to check mapping completeness.

## Scope and evidence

This is a documentation, source and automated test review. It covers the publicly documented browser capabilities found in the sources below. It does not establish feature parity by operating paid vendor accounts. Availability can depend on client, plan, administrator and rollout. A missing vendor tag means the cited material did not establish support on that surface. It does not establish absence.

| Key | Primary source and scope |
|---|---|
| O | [ChatGPT Chrome extension](https://chromewebstore.google.com/detail/chatgpt/hehggadaopoacecdllhhajmbjkdcmajg?hl=en-US), listing version 1.26.1217.11231, updated 18 December. Direct Chrome features, background work and example tasks. |
| W | [OpenAI browser guide](https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app), specifically the Chrome and web integration section. |
| C | [Claude in Chrome](https://support.claude.com/en/articles/12012173-get-started-with-claude-in-chrome). Includes Cowork, classic panel and desktop dependencies. |
| P | [Claude permissions](https://support.claude.com/en/articles/12902446-claude-in-chrome-permissions-guide). Approval modes, site policies and sensitive operations. |
| K | [Claude Code with Chrome](https://code.claude.com/docs/en/chrome). CLI and editor integration, debugging, screenshots, files, testing and recordings. |
| B | [Claude workflow examples](https://claude.com/resources/use-cases-category/claude-in-chrome). Examples of outcomes, not guaranteed integrations. |
| D | [ChatGPT desktop browser](https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app). Adjacent selection, adjustment and local preview tools. |
| S | [ChatGPT site tools](https://help.openai.com/en/articles/20001423-using-site-tools-in-the-chatgpt-desktop-app). Adjacent WebMCP support for participating sites. |
| H | [ChatGPT cloud browser](https://help.openai.com/en/articles/20001280-using-cloud-browser-in-chatgpt). Separate remote session, takeover and sign-in. |
| E | [OpenAI enterprise controls](https://help.openai.com/en/articles/20001510-manage-browser-and-computer-use-in-your-enterprise-workspace). Workspace-level governance. |
| A | [Atlas retirement](https://help.openai.com/en/articles/20001371-chatgpt-atlas-retirement) and [original Atlas announcement](https://openai.com/index/introducing-chatgpt-atlas/). Historical ideas only. |
| T | Tea for Three requirement or engineering recommendation, including interpretation of the [original 64 use cases](use-cases.md). |

**Read the matrix** — Tested means the named narrow path has an automated assertion. Present means code exists without adequate end-to-end proof. Partial means only some of the user outcome works. Missing requires implementation. Boundary means an intentional limit or separate product decision. Each row includes a proposed acceptance check. Tests here describe outcomes, not a claim that the proposed check already passes. Numbers in the last column index the original scenarios, with each assigned once to its primary acceptance gate.

## Conversation and page understanding

| ID | Reference | Capability | 0.2.0 | Evidence or minimum acceptance check | Cases |
|---|---|---|---|---|---|
| 01 | C O | Persistent panel, icon and keyboard launch | Present | Exercise the native toolbar, shortcut and panel across windows. Current tests open panel.html directly. | — |
| 02 | W O K | Start from web, desktop or editor with a specific existing tab | Missing | A T3 thread requests a tab and Chrome shows the requesting thread before sharing. No unsolicited tab enumeration. | — |
| 03 | O C | Conversation history and continuation | Tested | Two turns survived reload in a real isolated T3 instance. Also test Open in T3 with an authenticated client. | 30 |
| 04 | C | Mobile and cross-device continuity | Partial | T3 links exist. Verify continuity on a second device without transferring local grants. | — |
| 05 | C T | Model and project selection | Partial | Manual IDs and suggestions exist. Discover supported models and image capability from the connected instance. | — |
| 06 | T | Multiple connections | Tested | Separate server credentials, switching, draft cancellation, prompts and one-account fallback. Independently verify restart persistence and token expiry. | — |
| 07 | C W | Current page awareness | Partial | Explicit attach works. Show current, attached, stale and unshared states. Switching tabs must not transmit anything. | — |
| 08 | O C | Questions and summaries in signed-in tabs | Partial | Test with synthetic authenticated HTML. Distinguish viewport, selection and complete document. Check answer accuracy with a live provider. | 01,21,45 |
| 09 | C D T | Ask about a highlighted passage | Present | Test the actual context menu, lost selection, nested elements and denied pages. Never silently expand a selection to a page. | 03,04 |
| 10 | O C T | Full document reading, long threads and transcripts | Partial | Current extraction stops at 16k characters or a traversal budget. Verify offscreen paragraphs, headings, code and timestamps. Report missing content. | 05,09 |
| 11 | D T | Verifiable citations and jump to evidence | Partial | Source buttons display captured text. Verify exact quotes locally, highlight the correct occurrence and flag changed documents. | 02 |
| 12 | C O | Multi-tab comparison | Tested | Two fixture extracts appeared together. Test all five slots and require citations for each claim and each conflicting figure. | 11,12 |
| 13 | C W | Tab picker and grouped sources | Missing | Select approved tabs by title or group from a picker, revoke one and demonstrate exclusion from the next request. | — |
| 14 | C D | Visual region question | Partial | Cropping and one image exist. Test real screenshot capture, crop coordinates at two zoom levels and interpretation by a vision provider. | 06 |
| 15 | D | Select DOM item or multiple items by drawing a box | Missing | Pick two products, preview attached names, bounds and sanitized identifiers, then deselect one. | — |
| 16 | D T | Preview a localhost design change | Missing | Temporarily adjust text, spacing, font or color on a selected element. Undo locally before handing the proposal to T3. | — |
| 17 | C | Contextual actions and site-specific guidance | Partial | Four fixed starters. Detect a table, article, issue or form locally and offer relevant actions without sending page data. | 57 |
| 18 | O C T | Tables and structured extraction | Missing | Preserve row and column relationships, units and original source. Export safe CSV and report omitted rows. | 31 |
| 19 | D T | PDFs, canvas apps, frames and shadow roots | Partial | A screenshot is a workaround. Label unsupported regions, handle accessible frames and open roots, allow reviewed PDF import with page citations. | 10 |
| 20 | A T | Explicit page memory and change comparison | Missing | Save one opt-in baseline, compare later and delete it. Never index all browsing by default. | 20 |

## Acting on a page and working across tabs

| ID | Reference | Capability | 0.2.0 | Evidence or minimum acceptance check | Cases |
|---|---|---|---|---|---|
| 21 | C | Point out a control | Present | Highlight a visible labeled control, scroll it into view and verify the page was unchanged. | 07 |
| 22 | C O | Reviewed click | Partial | A changed label is rejected. Test an actual click followed by verification of the expected page change. Reject an unexpected redirect. | — |
| 23 | C O | Reviewed field fill | Tested | Empty text field only. Wrong-tab and changed-target cases are tested. Verify validation and autosave separately. | 44 |
| 24 | C O | Complex forms | Missing | Support checkboxes, radios, dates, dropdowns and validation. Preview a multi-field diff and stop before submission. | 35 |
| 25 | C K | Inline rewriting and rich editors | Missing | Replace only the selected range in a test editor, preserve links, support undo and distinguish autosave from local drafting. | 08,22 |
| 26 | C K | Navigation and browser controls | Missing | Navigate, back, forward, reload, search text, scroll containers, wait for an element and handle a popup with new-origin review. | — |
| 27 | K T | Interaction beyond click and fill | Missing | Test hover, keyboard shortcuts, drag and drop, dialogs and focus changes. Report when a site needs a real user gesture. | — |
| 28 | C O K | Multi-step planning and execution | Missing | Demonstrate observe → propose → approve → act → verify → repeat. Stop after a bounded budget, repeated failure or changed scope. | 32 |
| 29 | C O K | Dedicated working tabs | Missing | Open, group and close only task-owned tabs. Preserve pre-existing tabs, pin state and user focus across session changes. | 19 |
| 30 | O | Organize and clean up tabs | Missing | Preview groups and duplicates, skip pinned tabs or uncertain edits and retain a reopen list. | 17,18 |
| 31 | O | Search past browsing history | Missing | Ask separately for a time range, filter locally and send only explicitly selected hits. | 16 |
| 32 | C O | Background operation | Missing | Close the panel, keep one approved task progressing, show its state and support an immediate local stop. T3 running independently does not provide browser execution. | — |
| 33 | C | Completion and approval notifications | Missing | Provide an optional notification that returns to the correct task without private content. | 62 |
| 34 | H C T | Pause, take over, resume and stop | Partial | Run interruption exists. Test local grant revocation before server acknowledgement, user intervention and explicit resume after fresh inspection. | 61 |
| 35 | T | Recovery and duplicate prevention | Partial | Delivery uncertainty is surfaced. Persist minimal receipts, drop an acknowledgement after a write, reconnect and verify no duplicate. | 64 |
| 36 | O C | Action approvals and questions inside chat | Partial | Browser proposals have a confirmation. T3 questions require leaving the panel. Resolve a pending question once and reconcile across clients. | — |

## Workflows, data and development

| ID | Reference | Capability | 0.2.0 | Evidence or minimum acceptance check | Cases |
|---|---|---|---|---|---|
| 37 | C | Saved instructions | Partial | Save, reuse and delete exist. Add naming, edit, slash search, parameters, import/export and duplicate handling. | 58 |
| 38 | O C | Skills, plugins, connectors and files | Partial | A provider may have tools. The sidebar lacks discovery, scope preview and invocation receipts. Run one approved skill with two sources. | 63 |
| 39 | C | Record and replay workflows | Missing | Classic Claude panel feature. Record semantic actions, scrub private inputs, edit, dry-run and pause on changed targets. | 59 |
| 40 | C | Scheduled tasks | Missing | Distinguish desktop scheduling from legacy shortcuts. Test timezone, sleep, missed runs, expired grants and one outstanding run. | 29,60 |
| 41 | C O | Add an image to chat | Tested | One local image reached the T3 upload path in a synthetic turn. Verify multiple attachments, validation, cleanup and provider rendering. | — |
| 42 | O C K | Upload files to websites | Missing | Preview exact file and target account. A chat upload is different. Confirm the target site received the intended file. | 40 |
| 43 | O K | Single and bulk downloads | Missing | Preview trusted origins, filenames and count. Handle collisions, cancellation and partial failure with a manifest. | 39 |
| 44 | O K B | Documents and slide decks | Missing | Create a sourced memo or deck in a sandbox destination. Verify access, final content and output link. | 15,27,42 |
| 45 | O B | Spreadsheets and charts | Missing | Preview formulas and target range, preserve existing formulas, verify chart series and avoid overwrites. | 41 |
| 46 | B K | Calendar and inbox workflows | Missing | Prepare an agenda from calendar and mail. Separately approve invites, room reservations and archive batches. | 23,24,25 |
| 47 | B O | CRM, support and project tracking | Missing | Match the correct customer, preview changes, detect duplicates and verify record or ticket links. | 26,34 |
| 48 | B O | Drive, CMS and inventory management | Missing | Test moves, permission preservation, reconciliation, draft vs publish and per-item recovery. | 28,36,37 |
| 49 | B O | Authenticated dashboard reporting | Partial | Visible text works. Verify selected date, filters, chart units and matching totals across authenticated test pages. | 33 |
| 50 | O B | Shopping, travel and expenses | Partial | Manually compare attached pages. Test totals, cancellation terms, receipt matching and reviewed preparation. Leave payment to the user. | 14,38,43 |
| 51 | C K | Console, network and DOM diagnostics | Missing | Capture one scoped error and request status, redact secrets before storage, detach on stop and demonstrate no unrelated traffic. | 51 |
| 52 | K O | Website testing and QA | Missing | Execute an authorized synthetic checkout, keyboard path and responsive regression. Report expected vs observed evidence per step. | 49,50,52,54,56 |
| 53 | K D T | Browser bug to repository fix | Partial | Project chat and crops exist. Capture element evidence, identify candidate files, review handoff, run isolated checks and return the diff with proof. | 46,47,48,55 |
| 54 | K | Export screenshots and demo GIFs | Missing | Separate recording indicator, pause, redact, preview, save or discard. No recording of sensitive screens. | — |
| 55 | K T | Turn a demonstration into a regression test | Missing | Generate an editable Patchright test with data fixtures, run it twice and verify a deliberate regression fails. | 53 |
| 56 | S | Website-provided tools | Boundary | Evaluate WebMCP separately. Inspect the active page's tool schema, confirm account and arguments, invalidate on navigation. | — |

## Permissions, trust and deployment

| ID | Reference | Capability | 0.2.0 | Evidence or minimum acceptance check | Cases |
|---|---|---|---|---|---|
| 57 | P W E | Site permission manager | Partial | Chrome grants temporary access. Add a readable origin list with deny, allow once, allow for task and revoke. Test redirects, subdomains, frames and expiry. | — |
| 58 | P E | Approval modes | Partial | Manual review exists. Separate read, guide and act. Require a tested policy before automatic low-risk actions. | — |
| 59 | P | Skip all approvals | Boundary | Deliberately omit blanket bypass. Keep manual confirmation for consequential effects even on trusted sites. | — |
| 60 | P E | Protected actions and blocked categories | Partial | Input heuristics miss intent. Treat authorization, deletion, posting and external transfers distinctly. Hand off payment, account creation, ID and credential handling. | — |
| 61 | C H | Credential and MFA handoff | Boundary | Adopt pause and manual entry. Vendor password-manager integrations and desktop secure forms require independent trusted channels. Never copy credentials into model context. | — |
| 62 | O C T | Cross-site and cross-account transfers | Partial | Attachment review shows destination. Require a distinct data-transfer preview before writing private research into another account or domain. | 13 |
| 63 | P E T | Prompt injection and independent tool restrictions | Partial | Content labeling and typed proposals exist. Test account, tool and document confinement against untrusted fixtures before increasing autonomy. | — |
| 64 | P T | Redaction, retention and data deletion | Partial | Basic exclusions exist. Add pre-send editing, local purge, screenshot masking, expired connection cleanup and disclosure of provider retention. | — |
| 65 | E P | Enterprise policies | Missing | Centrally enforce origin lists, feature switches, transfer restrictions, approval durations and diagnostics controls. Local settings cannot weaken managed restrictions. | — |
| 66 | H D | Isolated or remote browsing | Boundary | Existing Chrome session only. If adopted, separate local, temporary and hosted profiles with unmistakable account and cookie boundaries. | — |
| 67 | O C K | Client compatibility and recovery | Partial | Test Chrome and ungoogled Chromium separately, pairing errors, sleeping server, version incompatibility and updates with panel open. Verify other browsers before advertising support. | — |
| 68 | A | Browser replacement features | Boundary | Atlas retired. Exclude default browser, password/bookmark import, omnibox search replacement and passive browsing memory from the extension baseline. | — |
| 69 | T | Accessibility of the sidebar | Partial | Test keyboard-only review, focus return, status announcements, narrow widths, zoom, high contrast and reduced motion. | — |
| 70 | T | Task audit and explanation | Missing | Show user request, approved scope, action, observed effect, skipped steps and outstanding uncertainties. Allow local deletion and redacted export. | — |

## Highest-priority review findings

These are code review observations. Proposed failure cases are regression tests to add, not claims of demonstrated compromise.

1. **A stable button can conceal a changed transaction.** [Page execution](../extension/page.js#L80) checks the node, label, URL and a few values. The same Save button can remain while recipient, order total or selected customer changes around it. The [confirmation](../extension/panel.js#L627) does not show that surrounding state. Until a meaningful target summary can be checked, downgrade unknown write actions to highlighting. Test changing only the recipient after review.
2. **Review does not enforce a T3 tool sandbox.** [Context instructions](../extension/context.js) request restraint, while [sending](../extension/panel.js#L652) verifies a runtime label. Previews cannot constrain independent tools, alternate clients or provider behavior. Test the configured runtime with synthetic canaries and require enforceable isolation before unattended capture or actions.
3. **Text coverage is easy to overestimate.** [Extraction](../extension/page.js#L150) checks intersecting text nodes, not exact visible glyphs. It may include offscreen portions of a long node. Its traversal cap can stop early without setting the text-length truncation flag. The selection path has different visibility checks. Return an explicit coverage reason and test very long nodes, clipped elements, dynamic pages, hidden text and an exact 16,000-character boundary.
4. **The action record stops at dispatch.** [Execution](../extension/page.js#L112) uses a synthetic click or an input event. [Review](../extension/panel.js#L627) refreshes the T3 conversation, not the site result. Add a separate observation and an unknown-outcome state. Test a delayed response, a validation failure and navigation after a successful submit. Never automatically repeat an uncertain write.
5. **Source numbers are model instructions.** [Prompt composition](../extension/context.js) requests references and [rendering](../extension/panel.js#L276) offers source buttons for the pending reply. Those buttons do not prove that a claim appears on that page. Bind evidence to stored excerpts, label stale pages and ensure citations survive thread reload without granting page access.
6. **Connection lifecycle needs explicit user feedback.** [Accounts](../extension/accounts.js) store opt-in bearer tokens in the profile, remove expired entries on enumeration and delete saved prompts on forget. Separate prompt retention from credential expiry, make an expired account recoverable, and validate the environment identity on reconnect before presenting its project data. Test restart with two accounts and replacement of a local server on the same port.
7. **Attachments need stronger destination and privacy checks.** [Screenshot handling](../extension/images.js) checks tab identity and offers cropping. It does not redact sensitive pixels. [Page capture](../extension/page.js) can include identifiers in paths and text. Require explicit editing or masking before transfer and invalidate approval when the destination changes. Do not claim a sensitive-page guarantee.

## Recommended delivery order

| Stage | User outcome | Required proof |
|---|---|---|
| 1 · Trust the answer | Know which tab, account, part of the page and source support each answer | Coverage fixtures, exact quote checks, editable preview, account recovery and site revocation. Resolve findings 1–3 before expanding write access. |
| 2 · Finish a supervised task | Ask once, inspect a short plan and verify each step without manually reattaching | Two-site synthetic workflow, new-origin pause, changed-recipient refusal, immediate stop and no duplicate writes after interruption. |
| 3 · Make T3 useful for development | Point at a bug, capture redacted evidence, hand off to a project and verify the fix | Reproduce a failing fixture, show a reviewed diff, rerun in a temporary profile and attach before/after evidence. |
| 4 · Handle real work | Tables, documents, transfer controls, named skills, site adapters and tab management | Separate transfer grants, sanitized exports, count and destination checks, partial failure reports and rollback where supported. |
| 5 · Run repeatedly | Background groups, notifications, recorded workflows and scheduling | Recovery journal, time and step budgets, dry run, managed policies, logout handling, stop on ambiguity and no unattended sensitive writes. |

## Verification record

The packaged suite was run with `npm run verify`. Four unit tests, the two-server headless Chromium scenario and the real isolated T3 round trip passed. The last test uses a synthetic provider. [Unit tests](../tests/core.test.js), [browser tests](../tests/browser.js), [round trip](../tests/roundtrip.js) and [integration harness](../tests/integration.js) define what was actually exercised. No vendor login, paid model comparison, production form submission, native toolbar automation or external site write occurred during the audit.

Repeat the audit whenever vendor routing or T3 protocol changes. Keep the source tag, test fixture and acceptance condition together. A case number in this document is a traceability link, never evidence of completion.
