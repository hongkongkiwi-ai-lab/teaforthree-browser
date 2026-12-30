# Tea for Three privacy notice

Effective 26 December 2026. Tea for Three is an independent extension maintained by hongkongkiwi-browser. This notice covers the desktop extension and the optional local Tea bridge.

## What leaves your browser

- Quick searches open a search provider such as LinkedIn or Google with the terms you approve. Your browser’s normal sign-in and cookie settings apply. Marking an open Gmail conversation important interacts with Gmail directly.
- Pairing sends a pairing token to the local T3 Code server you select. Tea uses a resulting access token to load projects, threads and available tools. Protect both tokens like passwords.
- Sending a chat or approving a task can share prompts, selected passages, page addresses and titles, visible text and controls, files, form details or screenshots with local T3. These can contain personal information and private communications. T3 can pass them to your configured model provider, tools and connected accounts. An approved multi-step task can request more of the sources you selected. Schedules can run while the panel is closed. Check the scope before enabling one.
- Microphone audio and recordings you choose go to local T3 for transcription. Tea may resend audio after a dropped connection. Read-aloud uses local T3 or a system voice. Tea does not keep a recording library. Text you send to chat can become part of the conversation.
- Site access, optional tabs, history, downloads, tab groups and notifications support the specific browser tools you enable where available. Page watches can recheck approved pages in the background. Exported files stay wherever you save them. Store or GitHub update checks contact the relevant distributor.

Tea has no developer-operated analytics or advertising endpoint. We do not sell personal data or use it for advertising. Tea uses and transfers user data only to provide or improve its disclosed user-facing features, consistently with the Chrome Web Store Limited Use requirements.

## Storage and control

Session connections use browser session storage. Remembered credentials, some preferences, saved tasks, schedules and watch data can persist in the browser profile. Other people with profile access may be able to read these. Remove watches and schedules, disconnect accounts and revoke site permissions when finished. Remove the extension to clear its extension storage. Delete exports separately.

Disconnecting does not undo website actions or erase copies held by T3, providers, connected apps or websites. Review their settings and retention policies. Remove conversations and revoke credentials at the relevant service. Avoid sending passwords, payment information or content you lack permission to share.

## Chat, widgets and shared boards

Text drafts and editable chat fields use Chrome session storage. Do not enter passwords or other secrets. Saved answers include a short excerpt. Answer bookmarks, branch links, reading settings, widget progress, recorded prices, board versions and project notes follow the connection’s storage setting. Switching that setting moves the account’s boards, project notes and widget records. Other browser features may store preferences separately. Use Workspace to clear local data. Search reads available thread history from the selected T3 project without sending a prompt. A branch can include prior conversation text for review. Always review the destination and text before sending.

Choosing Share this board copies the conversation title and Markdown to the Mac’s local Tea database. Any agent connected to this user's Tea MCP server can read and update shared boards and request a reviewed browser task. Other browser profiles using the registered host can list or revoke boards. Live sync additionally shares choices and progress from the board preview. Form entries, editable documents, spreadsheet edits, price history and draft email text are excluded from automatic sync. Anything you explicitly include in shared Markdown or a message becomes part of that content.

The local SQLite database is outside Chrome. Tea does not encrypt it. Disconnecting, expiring a session and uninstalling the extension leave shared copies intact. Revoke them in Workspace under Storage and shared boards or use the local administration tool described in [Workspace](docs/workspace.md). Deletion cannot withdraw data already copied to files, conversations, agents or providers.

Loading media or opening a link contacts its destination. Portable boards and choice exports contain readable data. Keep them private and delete downloaded copies separately.

For privacy questions, [contact the maintainers](https://github.com/hongkongkiwi-browser/teaforthree-browser/issues/new). Issues are public. Never post personal data, tokens, transcripts or private screenshots.

## Conversation handoffs

Sending a checkpoint shares board text and selections with the T3 conversation, its participants and configured model. Revoking a local board does not delete messages. A branch can include archived page text and T3 image references you explicitly select. Browser controls and authorization are excluded. Check the receiving model and conversation before sending.
