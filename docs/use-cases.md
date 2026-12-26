# What would you ask T3 to do while browsing?

[Browser feature review and release priorities](browser-feature-audit.md) covers 70 capabilities, including a test target for each of the 64 original scenarios.

The two entry points should work together. Start in a webpage and bring a problem to T3, or start with a T3 task and grant it access to particular tabs. A small question should never require setting up an automation.

## Evidence and scope

These are public examples and capabilities, not a hands-on compatibility test. Each row below is a proposed T3 scenario. Tags identify supporting **capabilities**. They do not claim either vendor demonstrates that exact prompt, supports every site, or excludes an unlisted feature.

- **O** — [OpenAI's ChatGPT extension](https://chromewebstore.google.com/detail/chatgpt/hehggadaopoacecdllhhajmbjkdcmajg?hl=en-US) describes authenticated research, tab questions, office documents, record entry, expenses, batch downloads, testing, tab organization, background tasks, plugins, connected files, conversation history and permissioned browser history access.
- **A** — [Anthropic's Chrome guide](https://support.claude.com/en/articles/12012173-get-started-with-claude-in-chrome) describes the panel, grouped tabs, step-by-step assistance, screenshots, uploads, navigation, coding integration, diagnostics, sign-in help, notifications, prompts, skills, recording and scheduling. Some features depend on the classic panel, desktop app, account or admin policy.
- **W** — [Anthropic's worked examples](https://claude.com/resources/use-cases-category/claude-in-chrome) and [product walkthroughs](https://claude.com/claude-in-chrome) cover real business workflows, including dashboard metrics, meetings, product comparisons, CRM updates, inbox cleanup, cloud files and decks.
- **D** — [OpenAI's connected app walkthrough](https://developers.openai.com/training/walkthroughs/connect-your-apps) and [site tools](https://help.openai.com/en/articles/20001423-using-site-tools-in-the-chatgpt-desktop-app) describe adjacent desktop experiences. Treat these as integration ideas.
- **T** — proposed T3-specific or extended use case.

Release numbers refer to the [implementation plan](../PLAN.md). A later release may automate a task that an earlier one can already help with manually.

## 1. Read, learn and write in place

| # | Example request | Useful result | Basis | Release |
|---|---|---|---|---|
| 01 | What matters in this long article? | Five takeaways with jump links | O A | 1 |
| 02 | Where does this contract describe cancellation? | Exact paragraph, exceptions and missing details | O | 1 |
| 03 | Explain this highlighted error for a beginner | Plain language and a next check | O T | 1 |
| 04 | Translate just this paragraph and keep technical terms | Side-by-side text | T | 1 |
| 05 | Turn this tutorial into a checklist | Steps linked to headings | A | 1 |
| 06 | What does this part of the graph mean? | Annotated explanation of a selected crop, with uncertainties | A | 2 |
| 07 | Find the export setting and show me where to click | Highlighted control, one step at a time | A | 2 |
| 08 | Make my selected draft shorter | Reviewable replacement preserving links | T | 2 |
| 09 | Make study cards from this lecture transcript | Question and answer pairs with timestamps when present | T | 1 |
| 10 | Answer questions about this scanned PDF | Explicit file import and page references if supported | T | 4 |

## 2. Research and manage tabs

| # | Example request | Useful result | Basis | Release |
|---|---|---|---|---|
| 11 | Compare these three pricing pages for 12 seats | Normalized totals, billing periods and citations | O W | 2 |
| 12 | Which sources disagree about this claim? | Evidence table separating fact and inference | O A | 2 |
| 13 | Compare public docs with our private wiki | Private gap analysis with source boundaries | O A | 2 |
| 14 | Shortlist hotels matching these dates and conditions | Price, taxes, location and refund rules, no booking | W T | 2 |
| 15 | Research competitors and prepare a deck | Sourced slides and links to originals | O W | 4 |
| 16 | Find that design article I saw last week | Time-limited local history search with selected hits shared | O | 4 |
| 17 | Group these 30 tabs by project | Proposed names, groups and undo map | O A | 3 |
| 18 | Close duplicates but preserve drafts and pinned tabs | Review list, skipped uncertain matches, reopen URLs | O | 3 |
| 19 | Keep researching while I use another tab | Separate working group, progress and completion alert | O A | 3 |
| 20 | What changed since I opened this page yesterday? | Diff against an explicitly saved snapshot | T | 5 |

## 3. Email, meetings and collaboration

| # | Example request | Useful result | Basis | Release |
|---|---|---|---|---|
| 21 | Catch me up on this conversation | Decisions, open questions, owners and dates | O A | 1 |
| 22 | Draft a reply using our returns policy | Editable reply with private notes excluded | A D | 2 |
| 23 | Prepare me for tomorrow's meetings | Agenda plus related email threads and missing prep | W | 3 |
| 24 | Find a free slot and reserve a room | Preview timezone, attendees and room before booking | W | 3 |
| 25 | Sort promotional mail and archive old offers | Sample labels, exclusions and batch approval | W | 3 |
| 26 | Convert meeting notes into project tasks | Proposed owners and due dates, then confirmed ticket links | A T | 3 |
| 27 | Turn this Slack discussion into a decision memo | Draft document with source links | D O | 4 |
| 28 | Organize this Drive folder by customer | Preview moves, preserve sharing and skip ambiguous files | W | 3 |
| 29 | Prepare a weekly update from several dashboards | Recurring draft with date range and failed sources | W A | 5 |
| 30 | Pick up the same question in T3 desktop | Same thread and context provenance, no silent new tab access | O A T | 1 |

## 4. Business operations, files and data

| # | Example request | Useful result | Basis | Release |
|---|---|---|---|---|
| 31 | Extract this results table | CSV with original headers, row count and source URL | A O | 2 |
| 32 | Collect every page of these results | Deduplicated rows, stop limit and partial-result warning | O A | 3 |
| 33 | Pull our conversion metrics for last month | Values with date, filters, units and dashboard links | W | 3 |
| 34 | Update my sales pipeline from call notes | Matched CRM record, field diff and verified save | W | 3 |
| 35 | Fill my timesheet from these entries | Proposed hours, gaps and totals before submission | O | 2 |
| 36 | Reconcile inventory across two portals | Mismatch report, then approved corrections by SKU | O | 3 |
| 37 | Turn this draft into a CMS post | Preview slug, formatting and media, separate publish approval | O | 3 |
| 38 | File this trip's expenses | Receipts matched to rows, currencies checked, review before submit | O D | 4 |
| 39 | Download all monthly invoices | Approved list, duplicate handling and failed file report | O | 4 |
| 40 | Upload these product photos | File and destination preview with per-item result | A O | 4 |
| 41 | Clean up this spreadsheet and chart revenue | Proposed formulas, changed range and new chart | O | 4 |
| 42 | Produce a client report from this portal with no API | Local or cloud document with source dates | O W | 4 |
| 43 | Compare vendors and prepare a shopping cart | Itemized review, user completes payment | W T | 3 |
| 44 | Populate a support form from this ticket | Preview field mapping and omit internal-only notes | A O | 2 |

## 5. Development, testing and design

| # | Example request | Useful result | Basis | Release |
|---|---|---|---|---|
| 45 | Explain this CI failure | Failing step, relevant excerpt and suggested investigation | O T | 1 |
| 46 | Point at this broken button and report the bug | Cropped image, accessible name, route and repro steps | A T | 2 |
| 47 | Which component renders this element? | Selected element evidence and candidate source locations | A T | 3 |
| 48 | Fix this layout and verify it | Explicit project handoff, diff, test and before/after evidence | A T | 3 |
| 49 | Test signup on staging | Step log with expected and actual outcomes, synthetic data only | O A | 3 |
| 50 | Check the fix on mobile and desktop | Isolated viewport checks with evidence for each width | O T | 3 |
| 51 | Why is Save failing? | Opt-in console error and redacted request status timeline | A | 4 |
| 52 | Check keyboard navigation and labels | Focus path, missing names and suggested fixes | O T | 3 |
| 53 | Turn my demonstration into a regression test | Reviewed steps and reproducible Patchright fixture | A T | 5 |
| 54 | Compare staging to production | Visual and text differences with dynamic regions excluded | O T | 3 |
| 55 | Turn an issue and its linked docs into a change plan | Project-aware plan with acceptance criteria | O T | 3 |
| 56 | Verify this PR's preview deployment | Checklist linked to PR requirements and evidence | O A T | 3 |

## 6. Repeat, delegate and recover

| # | Example request | Useful result | Basis | Release |
|---|---|---|---|---|
| 57 | Suggest what I can do here | Local prompts for an article, table, form or issue | A | 1 |
| 58 | Save this comparison prompt as /compare | Editable reusable prompt with named inputs | A | 2 |
| 59 | Watch how I export this report, then repeat | Reviewable recording without credentials or raw keystrokes | A | 5 |
| 60 | Check this portal every Monday | Schedule with timezone, missed-run policy and change notification | A | 5 |
| 61 | Stop when login is needed and let me take over | User completes sign-in directly, recheck origin before resuming | A D | 3 |
| 62 | Tell me when the export finishes | Bounded wait with notification and timeout | A | 3 |
| 63 | Run my T3 skill on these selected pages | Reviewed inputs and destination, result in project thread | A T | 4 |
| 64 | Resume after a browser restart | Last verified step, fresh page grant and no duplicate writes | T | 3 |

## Product implications

- **The unit of work is a task.** A thread can follow a user across pages. A browser grant stays attached to the specific approved pages. A new tab should never silently become the agent's target.
- **A draft is useful on its own.** Reading a timesheet, drafting rows, inserting them and submitting them are four separate capabilities. Autosave can turn insertion into a remote write.
- **Cross-site transfer deserves its own review.** Access to a private wiki and a customer ticket does not imply permission to paste the wiki into the ticket.
- **Success needs evidence.** Give the user a quote for a claim, a field diff for an edit, a receipt for a submission or a passing check for a fix. Report unknown outcomes honestly.
- **Repeatability arrives last.** A recorded workflow needs reliable single-run behavior, limits, checkpoints and recovery before it can run on a schedule.
