# Tea for Three 0.6.0 browser parity review

Reviewed 26 December 2026 against [release e68d94a](https://github.com/hongkongkiwi-browser/teaforthree-browser/tree/e68d94a). This compares public documentation with released code and existing test evidence. It excludes ongoing voice work. No paid vendor account or live customer workflow was tested for this review.

The most useful next milestone is an approved research task that can continue after the panel closes. Have Tea compare five open job listings, follow a permitted detail link, pause on a login or new site, resume after handoff and return a cited shortlist to the original T3 thread. Switching the foreground tab must leave the task unchanged. Cancelling must prevent further steps. No applications or messages.

## Reading the inventory

Core means the narrow capability exists. Partial means significant work remains. Missing means no dedicated implementation for that outcome. Separate marks an intentional boundary or another product surface. The inventory mixes overlapping use cases, engineering goals and different vendor products. Counts are not a feature parity percentage.

13 Core · 6 Missing · 47 Partial · 4 Separate

## Vendor scope and sources

- O covers the [ChatGPT Chrome listing](https://chromewebstore.google.com/detail/chatgpt/hehggadaopoacecdllhhajmbjkdcmajg?hl=en-US). W covers the [Chrome integration in ChatGPT](https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app). The same guide describes the separate built-in browser under D.
- C covers [Claude in Chrome](https://support.claude.com/en/articles/12012173-get-started-with-claude-in-chrome), P its [permission modes](https://support.claude.com/en/articles/12902446-claude-in-chrome-permissions-guide) and K the [Claude Code integration](https://code.claude.com/docs/en/chrome). Classic recording, Cowork sessions and desktop scheduling have different prerequisites.
- B denotes example business tasks. H, E, S and A are adjacent cloud, administration, site-tool and historical browser surfaces. T denotes a Tea-specific objective. See the [original audit source key](browser-feature-audit.md#scope-and-evidence) for attribution. Tags explain why an item was reviewed. A tag does not imply that a vendor implements every proposed improvement.
- Tea evidence includes [model action contract](../extension/context.js), [action checks](../extension/page.js), [workflow engine](../extension/studio/workflows.js), [transfers](../extension/studio/transfers.js), [schedules](../extension/schedules.js), [page watches](../extension/watches.js) and [test suites](../tests/).

## Release comparison

| ID | Scope | Capability | 0.6.0 | What exists or what to build |
|---|---|---|---|---|
| 01 | C O | Persistent panel, icon and keyboard launch | Core | Toolbar and keyboard launch. Verify native panel placement across browsers. |
| 02 | W O K | Start from web, desktop or editor with a specific existing tab | Missing | Let a paired T3 thread request an existing tab. Show the requesting project and thread in Chrome. |
| 03 | O C | Conversation history and continuation | Core | T3 thread history and saved source snapshots. Reopening an extract gives no live grant. |
| 04 | C | Mobile and cross-device continuity | Partial | T3 conversations can outlive a panel. Add device-aware task handoff and reconnect. |
| 05 | C T | Model and project selection | Core | Project, provider and model selection for new chats. |
| 06 | T | Multiple connections | Core | Multiple paired local sessions. They can refer to the same T3 environment. |
| 07 | C W | Current page awareness | Partial | Domain follows the active tab. Add a visible, opt-in live context lease with an expiry. |
| 08 | O C | Questions and summaries in signed-in tabs | Core | Ask about a manually granted, signed-in page. Actual site layout can limit capture. |
| 09 | C D T | Ask about a highlighted passage | Core | Selection and context-menu attachment. |
| 10 | O C T | Full document reading, long threads and transcripts | Partial | Bounded article and page extraction. Add incremental reads for lazy lists and long threads. |
| 11 | D T | Verifiable citations and jump to evidence | Partial | Snapshots persist. Link individual claims to exact, verified quotes and flag stale text. |
| 12 | C O | Multi-tab comparison | Partial | Five static sources. Add iterative searches across approved live tabs. |
| 13 | C W | Tab picker and grouped sources | Partial | Tab selection and grouping. Tie access and cleanup to a named task. |
| 14 | C D | Visual region question | Core | Crop and mask screenshots before sending. |
| 15 | D | Select DOM item or multiple items by drawing a box | Partial | Single-element picker. Add multi-element box selection only if needed for design tasks. |
| 16 | D T | Preview a localhost design change | Core | Temporary style changes and undo. |
| 17 | C | Contextual actions and site-specific guidance | Partial | English shortcuts and a Gmail action. Add page-specific suggestions and reusable site instructions. |
| 18 | O C T | Tables and structured extraction | Partial | HTML table exports and charts. Handle pagination, virtualized grids and reconciliation. |
| 19 | D T | PDFs, canvas apps, frames and shadow roots | Partial | Some open shadow content. Missing robust frame, PDF and canvas workflows. |
| 20 | A T | Explicit page memory and change comparison | Core | Explicit saved baselines, line comparisons and short-lived element watches. |
| 21 | C | Point out a control | Core | Highlight a known control. |
| 22 | C O | Reviewed click | Core | One reviewed click with a fresh target check. Business success needs separate evidence. |
| 23 | C O | Reviewed field fill | Core | One reviewed fill of an eligible empty field with a value check. |
| 24 | C O | Complex forms | Partial | Manual multi-field preview. Add dependent field handling, validation and recovery. |
| 25 | C K | Inline rewriting and rich editors | Missing | Preview a replacement for a selected passage in a rich editor and support undo. |
| 26 | C K | Navigation and browser controls | Partial | Scroll and open task tabs. Add agent-directed navigation, back, forward and redirect checks. |
| 27 | K T | Interaction beyond click and fill | Missing | Add reliable hover, keyboard, drag and pointer actions with target verification. |
| 28 | C O K | Multi-step planning and execution | Missing | Add a goal-driven observation and action loop. Recorded sequences and manual continuation exist. |
| 29 | C O K | Dedicated working tabs | Partial | Background tabs can be opened. Bind them to a task, track ownership and clean up only created tabs. |
| 30 | O | Organize and clean up tabs | Partial | Groups and reviewed duplicate closing. Add semantic grouping with draft-aware previews. |
| 31 | O | Search past browsing history | Partial | Explicit seven-day history search. Add per-request range, site and result scope. |
| 32 | C O | Background operation | Partial | Text schedules and local checks survive panel closure. Interactive browser tasks require the panel. |
| 33 | C | Completion and approval notifications | Partial | Schedule delivery and watch notices. Add approval requests and verified completion alerts. |
| 34 | H C T | Pause, take over, resume and stop | Partial | Replay pause and takeover plus T3 interrupt. Unify these across live browser tasks. |
| 35 | T | Recovery and duplicate prevention | Partial | Step records without automatic replay. Add checkpoint recovery and verified duplicate prevention. |
| 36 | O C | Action approvals and questions inside chat | Partial | Local action confirmations exist. Handle T3 approval and clarification requests inline. |
| 37 | C | Saved instructions | Partial | Named slash prompts. Add parameters, editing, sharing and versioned import. |
| 38 | O C | Skills, plugins, connectors and files | Partial | T3 may use provider tools. Add a discoverable, permission-aware skills and connectors menu. |
| 39 | C | Record and replay workflows | Partial | Single-document replay, dry runs and versions. Support branching and navigation across documents. |
| 40 | C | Scheduled tasks | Partial | Text-only T3 schedules and local page checks. Schedule bounded browser workflows with approval queues. |
| 41 | C O | Add an image to chat | Core | Single reviewed image. Multiple attachments remain an enhancement. |
| 42 | O C K | Upload files to websites | Partial | One visible file input. Add multi-file support and site-level confirmation. |
| 43 | O K | Single and bulk downloads | Partial | Small same-origin batches with receipts. Add explicit destination changes and resumable transfers. |
| 44 | O K B | Documents and slide decks | Partial | Editable local ODT and ODP exports. Add reviewed edits to existing online documents and presentations. |
| 45 | O B | Spreadsheets and charts | Partial | ODS totals and local charts. Preserve existing cloud formulas and verify edited ranges. |
| 46 | B K | Calendar and inbox workflows | Partial | One Gmail importance action. Extend to inbox triage, drafts and calendar conflicts. |
| 47 | B O | CRM, support and project tracking | Missing | Build a tested record-matching, preview and save workflow for a CRM or ticketing tool. |
| 48 | B O | Drive, CMS and inventory management | Missing | Add verified file moves, CMS drafts and inventory reconciliation with per-item receipts. |
| 49 | B O | Authenticated dashboard reporting | Partial | Current page and table reads. Validate report filters, dates, units and totals. |
| 50 | O B | Shopping, travel and expenses | Partial | Search launchers and comparison prompts. Add multi-page research, receipt matching and expense drafts. |
| 51 | C K | Console, network and DOM diagnostics | Partial | Short error samples and resource summaries. Add scoped filtering, navigation continuity and richer evidence. |
| 52 | K O | Website testing and QA | Partial | Exported tests run in fixtures. Add a user-triggered isolated rerun with viewport and keyboard checks. |
| 53 | K D T | Browser bug to repository fix | Partial | Issue handoff and text verification. Return a reviewable diff and linked before/after evidence to the same task. |
| 54 | K | Export screenshots and demo GIFs | Partial | Manual GIF frames and masks. Add timed capture, preview and pause with a visible indicator. |
| 55 | K T | Turn a demonstration into a regression test | Partial | Exported Patchright scripts and final assertions. Generate per-step assertions and run from a project. |
| 56 | S | Website-provided tools | Separate | Website-provided tools require a separate trust and compatibility review. |
| 57 | P W E | Site permission manager | Partial | Host rules and Chrome grants. Add expiring grants per task, tab and action type. |
| 58 | P E | Approval modes | Partial | Read-only and manual review. Support bounded automatic observation and plan approval. |
| 59 | P | Skip all approvals | Separate | Keep blanket approval bypass out of the default roadmap. |
| 60 | P E | Protected actions and blocked categories | Partial | Input filters and approvals. Add explicit limits for posting, deletion, payments and account changes. |
| 61 | C H | Credential and MFA handoff | Partial | Manual login. Pause, verify the expected site and account, then resume without handling credentials. |
| 62 | O C T | Cross-site and cross-account transfers | Partial | Individual transfer review. Track source, destination, account and data fields across the whole task. |
| 63 | P E T | Prompt injection and independent tool restrictions | Partial | Untrusted context instructions and browser checks. Enforce provider tool confinement before automatic page sharing. |
| 64 | P T | Redaction, retention and data deletion | Partial | Masks, redaction, local deletion. Add a single retention dashboard and expiration controls. |
| 65 | E P | Enterprise policies | Partial | Managed rules for origins and feature switches. Add policy visibility, deployment tests and audit records. |
| 66 | H D | Isolated or remote browsing | Separate | Cloud execution and separate remote profiles have different deployment requirements. |
| 67 | O C K | Client compatibility and recovery | Partial | Chromium fixture tests. Verify updates and reconnection across browser variants and T3 versions. |
| 68 | A | Browser replacement features | Separate | Default-browser features, bookmark migration and passive browsing memory are outside the extension scope. |
| 69 | T | Accessibility of the sidebar | Partial | Add keyboard-only, zoom, narrow-panel, motion and screen-reader coverage. |
| 70 | T | Task audit and explanation | Partial | Workflow events and transfer receipts. Link plan, approvals, observations and uncertainty in one timeline. |
