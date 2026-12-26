# Working with Tea browser tasks

## Try a comparison

1. Open two reports in the same Chrome window. Click the teacup in each tab to grant access. Optional title listing helps you find tabs. It does not give Tea permission to read them.
2. In the sidebar, choose a T3 connection and project. Type **@browser Compare these reports and quote the line behind each difference**. Choose both sources. Type a title or hostname in the tab filter, select all shown tabs or select a Chrome tab group. Check the selected count because filtering keeps your earlier selections. Leave browser actions off.
3. Review the model, goal and each source. Edit private text out of the previews. Titles, paths and any displayed control labels are separate from editable text. Remove the tab if those are sensitive.
4. Approve the plan. Tea sends the first snapshot and the list of source titles to a supervised conversation. The model can request the remaining approved snapshots. The panel can close while Chrome and T3 keep running.
5. Reopen **Tasks** for results. Expand a source to inspect what was captured. **Locate quote** finds a literal match within a single text node in the original document. A citation alone is no guarantee that an answer is correct.

Use `@Chrome` or `@browser` in Tea or in a listening thread. These are Tea commands. They do not require a ChatGPT subscription.

Up to eight sources, 16 provider turns, 30 minutes and ten task records per connection. Fresh snapshots and control references last five minutes for use in a new step. The session record can still show the evidence afterward. Model turns may incur charges. Models that ignore the step format may return an answer after one page.

## Actions and recovery

Enable **Allow T3 to propose reviewed browser actions** to expose supported labeled controls to the model. Review the proposed site, element, value and surrounding details before approving each action. Filling, selecting, clicking, hovering, dragging and limited key events work on compatible HTML. Sites may ignore synthetic input. A reviewed link can open in an inactive tab, optionally grouped. Link destinations sent to T3 omit queries and fragments. Chrome uses the original link, including the parameters. Inspect it before approving. Some sensitive or unsupported links need manual navigation.

Choose a time limit of 5, 10, 15 or 30 minutes. Expand **Limit actions and tabs** on the approval screen to narrow the plan. The worker checks the selected action types, tab IDs and exact origins. New tabs and different origins can supply reviewed evidence only. Each allowed change still requires approval. **Run again** starts a new review with actions off. Completed tasks can offer to close unmodified background tabs they opened. Check for unsaved edits first.

For long or scrolling pages, choose **Only capture text elements intersecting the viewport**. Text elements may extend beyond the visible pixels. After a reviewed scroll, inspect the new viewport before sharing. **Include visible same-origin embedded pages** adds text from accessible frames to the initial review. Frame extraction reads the document inside the frame regardless of the top-level viewport filter.

After a step, inspect the result, redact the refreshed evidence, then choose **Share and continue**. Tea can send changed lines when smaller. Earlier text remains in T3. A changed page or a locally verified field does not prove that a server saved the change. Login and sensitive decisions belong in the original tab. The English label checks cannot recognize every sensitive operation.

**Alt+Shift+P** pauses browser tasks and report schedules started in this window, across connections. Configure shortcuts in Chrome if needed. An in-flight turn can finish. **Stop task** attempts to interrupt the matching active T3 turn. **Take over** stops and returns to the source tab if still at its original address. Already applied actions remain. Interrupted writes and uncertain sends require inspection before continuing. **Export activity** saves goal, model, source paths and event notes. Check the file for private details.

## Start from T3

Choose an existing approval-required conversation. In **Tasks → T3 bridge** select **Listen**. Optionally check **Bind current tab to this conversation** before listening. The planner then requires that exact document even if you switch tabs. After a reload or navigation, reconnect the listener and send a new request. Send a new user message in that T3 conversation starting with `@browser` and a goal. An agent can instead return a single final line such as `TEA_REQUEST Compare the selected reports`. See the [optional agent instructions](../skills/tea-browser/SKILL.md). Tea checks for new requests about once a minute for up to 24 hours. Use **Check now** to refresh early. The inbox holds up to 12 requests.

Review the request, choose your tabs and approve the plan in Chrome. The task answers in the original thread. A listener grants no direct browser access. Wait until the original turn finishes. Disconnecting stops new requests. The bridge uses normal T3 messages. It does not register a native browser tool or grant another device control of Chrome.

Supported pending T3 questions and one-time approvals appear in the conversation. Tea checks that the request still matches before replying. Handle missing details, sign-in, secrets and unsupported requests directly in T3.

## Read a document or revisit a page

- In **Tasks → Page ideas → Read a PDF**, select a local file up to 20 MB. Choose up to 40 pages such as `1, 3-5`. Search or edit the extracted text and add it to the draft with page numbers. The excerpt is limited to 32,000 characters. Check reading order, especially in tables. Image-only pages need a screenshot. Password-protected documents need an unlocked copy.
- **Tools → History** searches the last 1, 7, 30 or 90 days. Optionally specify an exact hostname. Tea checks the latest 500 matching entries, groups identical paths, excludes restricted sites and presents up to 60 results. Select up to ten and edit the draft excerpt. Chrome's history permission stays in effect until revoked in **Tools → Site access**.
- **Tools → Site access → Managed policy and saved restrictions** lists saved hostname rules and administrator policy. Resetting a local rule cannot lift an administrator restriction. The additional policy keys are `DisableHistory`, `DisableNumericMonitoring` and `DisableTaskActions`.

## Monitor changes

**Tasks → Schedules** supports two separate workflows on up to five granted tabs. Both run in the current browser session for at most a day and stop on a changed document or lost access. Chrome can delay alarms. Use **Pause schedule** to suspend a report. Resuming schedules the next check one interval later. A check already underway may finish.

1. **Schedule local report** captures excerpts locally and waits for you to review them. Dismiss a pending report to allow another sample. Copying it to a draft leaves sending to you. You can also start from a saved skill without variables.
2. **Review numeric monitoring** looks for unique text lines such as `Stock: 22`. Choose up to five labels per document and review the destination. A change sends the goal, first site origin, source numbers, selected changed labels, units, and old and new numbers to a new supervised T3 thread. It does not send the captured document body. Repeats allow up to five provider turns total. No change means no turn. Missing or ambiguous measurements stop monitoring. Check the actual figures before relying on a result. Avoid sensitive values and remember that providers can have independent tools and charges.

## Local workflows

- **Tasks → Page ideas** suggests instructions for mail, jobs, shopping, travel, expenses, support, inventory, documents and other common sites. These are editable prompts. Results depend on the visible data and model.
- **Reconcile records** compares CSV or TSV data locally by exact first-column ID, flags duplicate and unmatched rows, and downloads a difference report. **Work with records** previews matched fields for one visible ID at a time. Check the account, record and any autosave. Tea does not submit the form.
- **Spreadsheet range** fills empty editable HTML grid cells from the selected anchor. Existing contents and formula-like prefixes are rejected. Native canvas editors need their own import tools. **Draft a meeting** downloads an ICS event without inviting anyone.
- **Select page elements** lets you drag over several visible text elements and edit the resulting excerpt before attaching it. It includes whole text nodes whose fragment centers fall inside the box. Press Escape to cancel.
- **Rewrite** replaces a selection in a plain field or single editable text node. Undo requires the same unchanged target. **Live context** compares local snapshots every five seconds for five minutes. Switching tabs or closing the view ends monitoring.
- **Skills** supports local templates, parameters such as `{{city}}`, JSON import and export. Review imported instructions.
- **Tools → Diagnostics** filters failures and slow resources and checks common accessibility issues. **Demo GIF → Timed demo** captures up to 12 visible frames. Pause, finish and review before saving. Keep sensitive details off screen. A normal chat can include four reviewed images totaling 10 MB.

## Data and limits

Task records, queued requests and local report schedules use Chrome session storage. They include page text and local tab addresses, which may contain private parameters. **Tasks → Data controls** clears these separately from saved skills. Forgetting a connection removes both. Files, T3 history, provider records, independent provider activity and open tabs persist. Site rules and Chrome permissions apply separately. T3 providers may have their own tools. The browser action limits do not enforce provider-side isolation.

The extension targets local T3 protocol 2. It reads visible HTML and accessible labels, including some open shadow trees. Cross-origin frames, closed shadow trees, canvas editors and the full platform accessibility tree are outside this capture path. No unattended site writes, remote browser profiles or browser replacement features are included. Live vendor workflows and every Chrome variant have not been certified. The [0.6 inventory](parity-0.6.md) is a historical baseline.
