# Working with Tea browser tasks

## Try a comparison

1. Open two reports in the same Chrome window. Click the teacup in each tab to grant access. Optional title listing helps you find tabs. It does not give Tea permission to read them.
2. In the sidebar, choose a T3 connection and project. Type **@browser Compare these reports and quote the line behind each difference**. Choose both sources. Leave browser actions off.
3. Review the model, goal and each source. Edit private text out of the previews. Titles, paths and any displayed control labels are separate from editable text. Remove the tab if those are sensitive.
4. Approve the plan. Tea sends the first snapshot and the list of source titles to a supervised conversation. The model can request the remaining approved snapshots. The panel can close while Chrome and T3 keep running.
5. Reopen **Tasks** for results. Expand a source to inspect what was captured. **Locate quote** finds a literal match within a single text node in the original document. A citation alone is no guarantee that an answer is correct.

Up to eight sources, 16 provider turns, 30 minutes and ten task records per connection. Fresh snapshots and control references last five minutes for use in a new step. The session record can still show the evidence afterward. Model turns may incur charges. Models that ignore the step format may return an answer after one page.

## Actions and recovery

Enable **Allow T3 to propose reviewed browser actions** to expose supported labeled controls to the model. Review the proposed site, element, value and surrounding details before approving each action. Filling, selecting, clicking, hovering, dragging and limited key events work on compatible HTML. Sites may ignore synthetic input. Plain links can open in inactive tabs, optionally grouped. Navigate links containing queries or fragments yourself.

After a step, inspect the result, redact the refreshed evidence, then choose **Share and continue**. Tea can send changed lines when smaller. Earlier text remains in T3. A changed page or a locally verified field does not prove that a server saved the change. Login and sensitive decisions belong in the original tab. The English label checks cannot recognize every sensitive operation.

**Alt+Shift+P** pauses browser tasks started in this window, across connections. Configure shortcuts in Chrome if needed. An in-flight turn can finish. **Stop task** attempts to interrupt the matching active T3 turn. **Take over** stops and returns to the source tab if still at its original address. Already applied actions remain. Interrupted writes and uncertain sends require inspection before continuing. **Export activity** saves goal, model, source paths and event notes. Check the file for private details.

## Start from T3

Choose an existing approval-required conversation. In **Tasks → T3 bridge** select **Listen**. Optionally check **Bind current tab to this conversation** before listening. The planner then requires that exact document even if you switch tabs. After a reload or navigation, reconnect the listener and send a new request. Send a new user message in that T3 conversation starting with `@browser` and a goal. An agent can instead return a single final line such as `TEA_REQUEST Compare the selected reports`. See the [optional agent instructions](../skills/tea-browser/SKILL.md). Tea checks for new requests about once a minute for up to 24 hours. Use **Check now** to refresh early. The inbox holds up to 12 requests.

Review the request, choose your tabs and approve the plan in Chrome. The task answers in the original thread. A listener grants no direct browser access. Wait until the original turn finishes. Disconnecting stops new requests. The bridge uses normal T3 messages. It does not register a native browser tool or grant another device control of Chrome.

Supported pending T3 questions and one-time approvals appear in the conversation. Tea checks that the request still matches before replying. Handle missing details, sign-in, secrets and unsupported requests directly in T3.

## Local workflows

- **Tasks → Page ideas** suggests instructions for mail, jobs, shopping, travel, expenses, support, inventory, documents and other common sites. These are editable prompts. Results depend on the visible data and model.
- **Reconcile records** compares CSV or TSV data locally by exact first-column ID, flags duplicate and unmatched rows, and downloads a difference report. **Work with records** previews matched fields for one visible ID at a time. Check the account, record and any autosave. Tea does not submit the form.
- **Spreadsheet range** fills empty editable HTML grid cells from the selected anchor. Existing contents and formula-like prefixes are rejected. Native canvas editors need their own import tools. **Draft a meeting** downloads an ICS event without inviting anyone.
- **Select page elements** lets you drag over several visible text elements and edit the resulting excerpt before attaching it. It includes whole text nodes whose fragment centers fall inside the box. Press Escape to cancel.
- **Rewrite** replaces a selection in a plain field or single editable text node. Undo requires the same unchanged target. **Live context** compares local snapshots every five seconds for five minutes. Switching tabs or closing the view ends monitoring.
- **Skills** supports local templates, parameters such as `{{city}}`, JSON import and export. Review imported instructions. **Schedules** samples a granted document into a local report, once or repeatedly for up to a day. Navigation or lost access stops it. Dismiss a pending report to allow another sample. Copying it to a draft leaves sending to you.
- **Tools → Diagnostics** filters failures and slow resources and checks common accessibility issues. **Demo GIF → Timed demo** captures up to 12 visible frames. Pause, finish and review before saving. Keep sensitive details off screen. A normal chat can include four reviewed images totaling 10 MB.

## Data and limits

Task records, queued requests and local report schedules use Chrome session storage. They include page text and local tab addresses, which may contain private parameters. **Tasks → Data controls** clears these separately from saved skills. Forgetting a connection removes both. Files, T3 history, provider records, independent provider activity and open tabs persist. Site rules and Chrome permissions apply separately. T3 providers may have their own tools. The browser action limits do not enforce provider-side isolation.

The extension targets local T3 protocol 2. It reads visible HTML and accessible labels, including some open shadow trees. Frames, closed shadow trees, canvas editors and the full platform accessibility tree are outside this capture path. No unattended site writes, remote browser profiles or browser replacement features are included. Live vendor workflows and every Chrome variant have not been certified. The [0.6 inventory](parity-0.6.md) is a historical baseline.
