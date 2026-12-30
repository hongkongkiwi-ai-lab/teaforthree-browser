# Continue a conversation in Tea and T3 Code

## From LinkedIn to a shortlist

1. Connect Tea to the T3 project you want to use. Pick a supervised conversation or start a new one. Ask Tea to find jobs on LinkedIn. Opening a search only sends the terms to LinkedIn.
2. On the results tab, click the teacup. Choose **Review results**, remove personal or irrelevant text and check the destination. Tea selects **Job shortlist**. Send the reviewed request. The shared conversation now contains the supplied excerpts and the reply. Missing listings, links or pay cannot be recovered from that snapshot.
3. Choose **Shortlist** on each role you want to keep. **Draft shortlist for T3** adds the selected details to your composer. Check and send the draft. You can also type a follow-up such as “Which two roles match my portfolio? Draft a cover letter for the first. Don’t submit it.”
4. Choose **… → Open in T3**. Continue in the same conversation. T3 has the messages and the evidence you sent. It does not inherit the LinkedIn login, open tabs or unsent choices. The conversation may be subject to provider context limits.
5. To get fresh data, enable **+ → Tasks → T3 bridge → Listen** on the same supervised thread in Tea. Send a new message in T3 such as `@browser Compare the latest requirements on these two job pages`. Review the incoming request in Tea, select tabs and approve the plan. **Check now** refreshes the inbox. The answer returns to the same thread. See [browser task limits](tasks.md).

For longer research, start with **+ → Tasks → New task**. **Open conversation** opens the task thread inside Tea and **Open in T3** links to it directly. An approved task can continue while the sidebar is closed. Wait for the current turn to finish before sending another. Login, page grants and action approvals remain in Chrome.

## What each client shows

Tea shows live assistant text when T3 exposes partial replies. If live delivery is unavailable it checks conversation history until the reply completes. Tea renders completed Markdown replies in the side panel, including compatible replies written in T3. While the panel is visible and idle, Tea checks the open conversation for new T3 replies every five seconds. Refresh manually to update the conversation list. The original answer remains available to Copy, Read aloud and export. Find searches loaded messages, including the original table. **More actions → Edit question** appends the question to a new draft. It never repeats a tool call or attaches old sources.

| Composer menu | Reply format | Tea controls |
| --- | --- | --- |
| Compare widget or Job shortlist | Markdown table, option in first column | Rank numeric columns, inspect sources, shortlist, draft a follow-up, switch to table, save CSV |
| Interactive plan | Markdown task list with `- [ ]` and `- [x]` | Check off steps and draft a progress update |
| Timeline | Time, Event and Details table | Expand events and draft a planning request |
| Flashcards | Question and Answer table | Reveal an answer, navigate and ask about a card |

Use outer pipes and at least three dashes per separator cell. Each table supports 2–20 rows and 2–8 columns. Tea converts up to eight tables per reply. Large replies above 100,000 characters or 1,500 lines stay plain text. URLs and factual details are model output. Verify them before relying on them.

Draft text stays in Chrome session storage per window and conversation. Remembered connections keep widget selections, plan progress and study position locally across restarts. Temporary connections keep them for the browser session. See [workspace controls](workspace.md) for sharing and deletion. Attachments need a new review. Send the selections or progress you want in T3 before leaving the browser session. Checks in a chat message stay local. For shared progress, enable live widget sync on a shared Workspace board and use its preview.

## Evidence in a branch

Open **More actions → Branch → Include archived evidence** to review earlier page excerpts and image references. All entries start unchecked. The new conversation supports up to five read-only excerpts and four images totaling 10 MB. Tea removes page controls and never transfers tab grants. Images are identified by filename, size and ID suffix, without a thumbnail. The receiving model must support images and T3 must retain the file. Review the final attachment list before sending.

## Conversations and commands

Open **… → Search and commands** or press **⌘K** or **Ctrl+K** to search conversation titles, view saved answers, navigate related branches, adjust reading preferences, insert a built-in slash command, or prepare a summary request. In the composer, type `/summarize`, `/explain`, `/translate`, `/extract`, `/compare`, `/plan`, `/tasks`, `/skills`, or `/<saved-skill-name>` to run a prompt template or open the matching browser-task flow. Press Enter to search available T3 message history in the current project. Refresh the thread list first to include newly created conversations. The search reads two conversations at a time and stops scheduling reads when closed. T3 can limit older history. Use **Save answer** to keep a bookmark and short excerpt. Drag PNG, JPEG or WebP images into the composer for review.

Clicking an inline citation `[1]`–`[5]` opens the attached source snapshot. When the cited sentence quotes a phrase from that page, Tea prefills **Locate on page** so you can scroll to and highlight the exact passage on the active tab.

**Expand view** opens a widget in a larger dialog. A dashboard combines separate Markdown sections. The renderer supports basic MathML expressions, including powers, subscripts, fractions and square roots, in inline math or math fences. Flow fences render simple arrow chains such as `Search --> Review --> Shortlist`. Unsupported code stays readable as text. Interactive controls are implemented locally.

## Optional T3 skills

The **tea-widgets** skill includes the renderer and the **tea-browser** skill describes how to request reviewed tab access. For a fresh installation, run `sh scripts/package-tea-skills.sh /path/to/new-directory` from the source checkout and copy the two generated folders into the active Codex skills directory. Start a new T3 session to discover the installed skills. Use **$tea-widgets** to request a compatible view or **$tea-browser** to request a browser task after enabling the listener. Installing the skills grants no Chrome access.

## T3 rendering

A Tea widget request without attachments asks the agent for a self-contained HTML view when its tools allow it. For reviewed page data or pictures, Tea requests Markdown only. Browser tasks also use text. In a later turn you can request an interactive version of the information already in the conversation. HTML views and Tea do not exchange live events. A T3-only HTML attachment needs a text reply for Tea to display its data.

To use the shared renderer in a T3 workspace with this source and Node.js, save the intended Markdown as a local file. Use a new output filename. The command reads standard input, writes one self-contained file and prints its absolute path.

```sh
node scripts/render-chat.js tea-view.html < answer.md
```

Ask the T3 agent to pass that path to `html_preview` and `html_render`. This uses the same rendering modules as the extension and does not require an extension API. Draft buttons in the HTML view show editable text for manual transfer. The file contains the supplied data. Keep it private. No HTML or script supplied by the model runs as widget code.
