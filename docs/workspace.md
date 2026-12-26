# Tea workspace on this Mac

## Continue research in T3

1. Load the unsigned **Tea-development** folder using Chrome’s **Load unpacked** control. The host accepts development ID `iddjojblmahmdkmabdikikpaggppcjfj` and release ID `gkgdpjkpniggjcpbmainkaifljdpcebp`. Changing extension ID requires a new pairing and keeps local storage separate. An unpacked extension with a different ID can still use chat and local boards. For shared boards on macOS, run `node bridge/install.mjs` with Node 24 from the source checkout. Register the installed script as a local stdio MCP server in T3 using Node as the command and the absolute path printed by the installer as the argument. See [chat setup](chat.md) for the optional skills and open a fresh T3 session for tool discovery.
2. In Tea, use a supervised conversation. For LinkedIn, open the search, sign in on the site and review the visible results. Remove any information you do not want sent. Send the reviewed question and choose the roles to shortlist. A search by itself gives T3 no results.
3. Choose **Draft shortlist for T3**. Choose **Workspace → Use current draft** and review the board text. Alternatively, **Edit on board** starts from an assistant answer. Save locally to keep it private to Tea. **Preview** renders Markdown. Restore a prior saved copy from the version menu. Tea keeps up to five prior copies.
4. To share, expand **Share with T3 tools**, read the disclosure and choose **Share this board**. Approve native messaging if Chrome asks. The title and board text become available to all agents with access to this Mac’s Tea MCP server. This is separate from sending a message to the provider. You can keep using the shared conversation alone instead.
5. Open the thread in T3. Try “Read my shared job board with tea_for_three, compare the two roles and add a checklist of missing information. Do not contact anyone.” The agent can use tea_list, tea_read and tea_update. A stale revision fails. If it needs fresh evidence, tea_request queues a single plain-language goal for review.
6. In Tea, open **Workspace → Check T3**. Compare changes, load the T3 version or keep your edits and publish. For a browser request, choose **Review tabs** and approve a plan or dismiss it. The panel checks the current shared board every 15 seconds while visible. A request never executes itself. Dismiss it when done.
7. **Revoke and delete shared copy** stops MCP access to that board. Clear the local version separately. Messages, provider records, files and information already read by agents are independent.

## Share interactive progress

Start with **Edit on board** on a reply containing the original table or checklist. Share the board, then choose **Enable live widget sync**. Make selections in the live board preview. Tea shares choices and progress from this preview only. It checks for changes about every 3.5 seconds while Workspace is visible. A stale edit pauses sync. Use **Check T3** to reload. Review text edits separately. Publishing identical text preserves progress. Matching tables and rows can keep progress across edits. Matching favors explicit ID columns, LinkedIn job IDs, unique source links and then unique first-column labels. Checklists match by item text. Ambiguous, renamed or removed items may lose their choices. **Stop sync and clear shared selections** leaves the shared text available.

In T3 ask “Show my shared job board with its current stages” or “Mark the second role as Interview on my shared board.” A T3 HTML view is a snapshot. Choose **Draft changes for Tea** and send the reviewed draft in T3 to apply choices through the local bridge. Reopen the view to see newer changes. Form entries, price history, chat clicks and unsent drafts stay local unless you explicitly include them in shared text.

From the source folder, run `node scripts/development.mjs /fresh/path/Tea-development` to create the unpacked folder and ZIP. This keeps the manifest version, removes the update URL and uses a public development key. No signing key is required.

## Organize your work

- Pin a thread and assign a folder name to group it in the conversation picker. Project memory is a manually edited note. Use **Add to draft** to include it in a request.
- **Branch** prepares a supervised conversation with the available earlier transcript and selected exchange. **Edit and branch** starts before the answer. **Retry with model** offers a model selection. **Regenerate** sends to a new supervised conversation after confirmation. Review the quoted text. Open **Include archived evidence** to select historical page extracts and supported T3 images. Images show the filename, byte count and end of the stored ID. Only select images you recognize. The server must still hold the original. Tool state, previous browser grants and history beyond the T3 window are excluded.
- Remembered connections retain widget selections, boards and project notes in Chrome local storage. Temporary connections use session storage. Unsent text drafts remain in session storage per window and conversation. Reattach evidence after reopening. Browser task grants do not survive a restart.
- Tea renders completed replies and polls active T3 runs for partial text. Timing depends on the provider. T3 HTML views are independent snapshots. Buttons in those views prepare text for manual transfer. Use a shared board to exchange edits. Choosing a row in one view does not change another view.

## Resume through a conversation

1. In a supervised conversation, open **Workspace → Transfer between devices → Draft checkpoint in conversation**. Alternatively, choose **Draft board checkpoint** in an interactive T3 view and paste the prepared text into the conversation. Review and send the complete draft without additional text. It includes the board text and supported choices. It will be visible in the thread and sent to the configured model.
2. Open the same conversation in another Tea profile connected to that T3 environment. Choose **Resume board → Load local copy** and then **Save locally**. A linked board must be detached before replacing it with a local copy. A checkpoint never replaces a shared board automatically.
3. For live shared boards, prefer **Draft changes for Tea** in T3. If the agent cannot apply the changes through MCP, open the same conversation in Tea and choose **Review widget changes** on the sent message. Only matching board IDs and revisions can be applied. If the agent already applied the change, refresh the board instead.

The receiving client needs access to the same conversation and checkpoint in its available history. This does not replicate live tabs, private fields, attached evidence, device permissions or browser sessions. File transfer remains available across independent environments.

## Resume and reconcile

- **Edit on board** brings the current chat selections into the local board editor. Choose **Save locally** to keep local progress. After sharing, enable live widget sync and use **Review local choices** to explicitly replace shared choices. Chat buttons stay private. **Dock** keeps Workspace open next to chat in a wide window or beneath it in the sidebar.
- Independent changes to widget fields can merge automatically. When sync pauses, use **Check T3** and inspect the current choices. Review the local version before replacing shared choices. Compare changed board text using **Compare T3 version → Merge into editor**. When line positions differ, review the whole version. Confirm the merged text before publishing.
- **Storage and shared boards** shows account storage usage. List and revoke shared copies on this Mac, including copies from disconnected accounts. Clearing drafts also clears saved private field edits across this account’s windows. Chat form edits last for the browser session. Preview field edits last for the open board with unchanged text.
- **Transfer between devices → Download board** creates a plaintext JSON file with Markdown and choices. Move it privately and import into an unshared conversation on the destination device. Review it and save locally. This transfers a snapshot. It does not transfer conversation credentials, a running agent or a login.
- A T3 HTML snapshot can prepare a draft. Where the host allows downloads it can also export a choices file for review on the same shared board. Only a matching board ID and revision can be applied. Ask the agent to reread the board if the revision changed.

## Widget formats

Use the composer menu. Tea also recognizes supported table headers in ordinary replies. The [chat guide](chat.md) explains the required Markdown syntax.

| View | Controls |
| --- | --- |
| Job shortlist | Sort, shortlist, filter longer lists and mark application stages manually |
| Shopping | Compare offers and record observed prices per table |
| Trip planner | Open a location in Google Maps after clicking the link |
| Calendar | Propose a time or download an ICS file for a valid UTC range |
| Email drafts | Edit recipients, subject and body, review or download an EML draft |
| Research | Check evidence and HTTPS source links |
| Questionnaire | Enter text and choose options for a reviewed draft |
| Media | Load individual HTTPS items on demand. Loading contacts that server |
| Data analysis | Compare a numeric column and total it by group |
| Task dashboard | Change statuses and prepare an update |
| Custom cards | Use a structured table with your own labels, without running generated code |

## Local administration

The bridge uses Node 24 and SQLite. The Mac installer in the source bundle is `node bridge/install.mjs`. It registers the native host for Chrome and Edge under the current user. The T3 server uses Node and the installed tea.mjs file over standard input and output. There is no listening network port. The shared database is local to this macOS user, outside the Chrome profile. It is not encrypted by Tea. It persists after disconnect, account expiry and extension removal.

Revoke before disconnecting. If you have already disconnected, use `node bridge/manage.mjs list` from the source folder, then `node bridge/manage.mjs revoke BOARD_ID` for the intended board. Changing Node installations may require running the Mac installer again and updating T3's server command.

## Test boundaries

The local tests use a disposable T3 server with a deterministic provider, synthetic sites and an isolated Chromium profile. The native test grants messaging to a disposable copy with the matching identity. It exercises both directions including revocation. An opt-in anonymous LinkedIn test also checks public job links and the review screen, then cancels. Real account access, a paid model, native permission prompts, upgrades in a regular profile, store publication and Edge, Firefox and Safari runtime behavior have not been verified. The Firefox and Safari packages are experimental. The bridge requires one of the registered Chromium identities.
