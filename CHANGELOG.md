# Changelog

What changed in each release. The release workflow publishes the section for the tag's version as the start of the GitHub release notes, followed by the list of merged pull requests.

## Unreleased

## 0.4.3 - 2026-12-29

- An AI provider that needs no API key now works on any server: you can fetch its models, test it and chat with it. It used to stop at "isn't allowed to receive your content yet", with no button to agree.
- The extension no longer asks for permission before it sends chats to an AI provider, and the "Needs permission" badge and the **Agree** and **Withdraw permission** buttons are gone. Your chats go to the providers you've added, and the line in each provider's settings still says which server that is and what it receives. **If you had withdrawn a provider's permission, or never gave it, that no longer blocks the provider: remove it, or its models, if it should receive nothing.**
- Updated bundled libraries: lucide-react 1.95.0 → 1.96.0, remend 1.5.2 → 1.5.3.

## 0.4.2 - 2026-12-28

- Diagrams in the side panel are now drawn by Mermaid 13. Some are laid out a little differently (mind maps spread sideways, edge labels sit in small boxes), and drawing a diagram no longer fetches pictures it links to from the web.
- A screenshot or other page action is no longer cut off when an earlier one finishes late, after the browser had already disconnected from the tab (for example because you pressed Cancel on its “started debugging this browser” bar).
- An answer to the assistant's question, or a message sent instead, is no longer lost when it arrives while the assistant is still busy with the steps before the question. The run used to stand still for ten minutes.
- The reasoning menu no longer says for a moment that a model's levels are unknown while they are still loading.
- The General settings page no longer jumps as it opens: the Translate into menu holds its place while it loads.
- The setup guide no longer jumps after a step opens, so a click on Back or another button is no longer lost while the step is still loading.
- The AI providers & models page no longer pushes its model settings down a moment after it opens.
- The Agents, Skills, Translate and Smart bar settings pages no longer jump a moment after they open, so a click made right away lands where you aimed it.
- A message sent right after switching back to a chat is no longer lost when that chat was still being saved.
- A change you just made, such as adding an AI provider or signing in to one, is no longer undone on screen, or lost, when an earlier save finishes late.
- In the setup guide, choosing an AI provider again right after skipping that step now keeps your choice.
- Updated bundled libraries: @noble/hashes 2.5.0 → 2.5.1, @radix-ui/react-accordion 1.3.1 → 1.3.6, @radix-ui/react-collapsible 1.2.1 → 1.2.6, @radix-ui/react-popover 1.3.1 → 1.4.1, @radix-ui/react-scroll-area 1.4.0 → 1.4.5, @radix-ui/react-select 2.4.1 → 2.5.1, @radix-ui/react-slider 1.3.6 → 1.7.1, @radix-ui/react-slot 1.5.0 → 1.5.4, @radix-ui/react-tabs 1.2.1 → 1.2.6, @radix-ui/react-toggle-group 1.2.4 → 1.2.6, @radix-ui/react-tooltip 1.4.1 → 1.5.1, dompurify 3.5.1 → 3.5.2, highlight.js 11.12.0 → 11.13.0, lucide-react 1.91.0 → 1.95.0, marked 18.1.1 → 18.4.4, mermaid 12.4.1 → 13.0.0, remend 1.5.1 → 1.5.2.

## 0.4.1 - 2026-12-22

- The built-in model list is up to date, so newer models such as GPT-6.3 Astra, Claude Opus 5.6, Claude Sonnet 5.6 and Gemini Helium offer their reasoning levels. Models a provider has retired, such as GPT-5 and o3 at OpenAI, are gone from its list. If your server still serves one, declare its levels under the model's Advanced settings.
- Reasoning levels your AI provider's model list reports are now offered, so a model the built-in list doesn't know, such as one served under another name, gets them too. This also applies to models you added before. Levels you declare yourself still come first.

## 0.4.0 - 2026-12-08

0.4.0 is the fourth public release of OpenBrowserAgent, after 13 test pre-releases. You can now sign in with a ChatGPT or OpenRouter plan instead of an API key, coding agents on your computer can use your browser, tasks can start on browser events, and the agent's steps fold into short lines. The notes of each pre-release are in this file, from 0.4.0-alpha.1 to 0.4.0-alpha.13.

**Status:** the same as 0.3.0. Chrome and other Chromium-based browsers (Edge, Brave, Arc) are the supported target. The Firefox and Safari builds are experimental: they build and pass the shared tests, but they have not been tested on real browsers yet. Safari has no system notifications, so there task results show only on the toolbar button and in the task list.

### Install or update

- **Chrome Web Store:** [OpenBrowserAgent](https://chromewebstore.google.com/detail/openbrowseragent/agklnmanaindpkdlmjnkodiainbkmabn) updates by itself once the store has reviewed 0.4.0.
- **Chrome / Chromium from the zip:** unzip `open-browser-agent-0.4.0-chrome.zip`, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked**, and select the unzipped folder. To update, replace the folder's contents and click the reload button on the extension's card.
- **Firefox (experimental):** `open-browser-agent-0.4.0-firefox.zip`. Load it as a temporary add-on from `about:debugging`.
- **Safari (experimental):** `open-browser-agent-0.4.0-safari.zip`. It needs Xcode's Safari web extension converter.
- `open-browser-agent-0.4.0-sources.zip` is the source package for store review.

### Highlights

- **Sign in with your plan.** A ChatGPT plan (Go, Plus, Pro, Business) or OpenRouter can stand in for an API key; the provider's own sign-in page opens in a tab. A ChatGPT sign-in follows you to your other devices when you sync keys, and its context size follows what the plan's own models allow. Adding a provider opens a searchable catalog of about thirty services with their addresses, models and reasoning levels filled in, and a custom endpoint for any OpenAI-, OpenAI Responses-, Anthropic- or Ollama-compatible server. The models you can add come from the provider's own server.
- **Failed replies say what to do.** A reply that fails says what ran out (a plan's usage, a workspace limit, an account's credit or quota, including Gemini's daily quota and an empty Anthropic balance), or that the key was refused, a rate limit was hit or the server was down, and offers the one action that fixes it: sign in again, retry, open the key field or manage usage. A Gemini reply that drops partway is requested again, as with the other providers.
- **Coding agents in your browser.** Coding agents on your computer, such as Claude Code, Codex and OpenCode, can use OpenBrowserAgent's browser tools with your tabs and sign-ins. Connect them in Settings → Advanced → **Local agents**, choose for each whether it may act or only read, and stop it from its chat in the side panel. This needs the local execution bridge's connector, version 1.1.0 or later.
- **Tasks that start on events and remember.** A task can start when a page matching an address loads, when the browser starts or when a download finishes. Schedules can run several times a day or monthly, and end on a date or after a number of runs. Each run sees what the last three found, so it can report only what is new. When your AI provider is out of quota or signed out, tasks wait instead of pausing, and you get one notification for the whole outage.
- **Skills where you use them.** Pin a skill to the smart bar, the right-click menu or a new chat. Explain, Improve writing, Fix spelling & grammar and Summarize are skills pinned by default. After you record a skill, review it and choose **Save** or **Save and try it now**.
- **Simpler agents.** One built-in agent, Browse, and a short list of capabilities in place of thirteen tool switches. Each is Allow or Off, and connected tools and commands on this computer can also be **Ask**, which shows the whole call and waits for your answer.
- **A calmer chat.** Tool steps fold into one line. An answer links the pages it relied on, with one **Sources** row below it. The composer has one chip for the model and its reasoning effort, `@` attaches an open tab, and the message box grows as you type.
- **A more capable agent.** It sizes what it reads by the model's real context window, works inside embedded frames and rich text editors, reads several pages in one step, tells you plainly when a click did nothing, and starts with shorter instructions and no step countdown.

### Good to know

- **New permission: `favicon`** (Chrome and other Chromium browsers). It shows a site's icon next to a source link, read from the browser's own icon cache. It adds no install warning, because `tabs` and all-sites access already cover it.
- **Tasks now act by default.** In 0.3.0 a task only read and reported unless you allowed its agent to act on its own. That setting is gone: a task uses its agent's tools the way a chat does, so one that used to only look can now click, type and submit. Turn on **Only look in this task** in a task's form to keep it to reading and reporting.
- **Your settings and data carry over.** Providers you added keep their keys, models and addresses. Your smart bar model and helper model are now one **Fast model** (the helper model, if you set both). If you used the built-in Ask agent, you keep an agent named Ask that can still only read, and agents you made keep exactly the tools they had.
- **Sync works as before.** The sync format did not change, so there is nothing to redo and no order to update your devices in. A device still on 0.3.0 keeps a task that starts on an event or uses a new kind of schedule, shows it as needing a newer version and does not run it.
- You bring your own model provider. Nothing is sent anywhere except the providers, MCP servers, translation engine and sync servers you choose.

Please report problems on the [issue tracker](https://github.com/Lumysia/OpenBrowserAgent/issues).

## 0.4.0-alpha.13 - 2026-12-08

- Tasks can now start on a browser event instead of a time: when a page you open matches an address such as shop.example/products/*, when the browser starts, or when a download finishes. A page-load task works in the tab you opened, and only on the page that loaded: if you move on before it starts, it skips that page. Events close together start one run, and event runs are capped per hour so a busy site can't run a task in a loop.
- Scheduled tasks can now run several times a day, monthly on chosen days (including the last day of the month), and stop on an end date or after a number of runs. Set it in the task form, or just tell the agent, for example "check this every weekday at 9 and 18 until the end of the month".
- When your AI provider is out of quota, rate-limited, signed out or down, scheduled tasks no longer pause after three tries. They skip their runs and wait, the task list says why with a button to sign in again or check usage, and you get one notification for the whole outage instead of one per task.
- Scheduled tasks and watches now remember what they found before. Each run sees the answers of its last three runs, so a task such as "tell me what's new on this blog" reports only what is new since last time.

## 0.4.0-alpha.12 - 2026-12-07

- Web searches no longer fail on result pages whose links hide where they lead, as Brave Search sometimes does: the results are listed with the address the page shows, and the search tab stays open so you can click one. A search with nothing to read now closes its tab and says so; only a page that looks like it is waiting for a check stays open.
- Tasks and watches now use the agent's tools the way a chat does, so a run can click, type and submit instead of only looking. The agent setting "Act on its own" and the extra per-device OK it needed are gone, and tasks that used to only look now act too; turn on "Only look in this task" to keep one to reading and reporting. The task form says plainly what a run may do.
- The task device picker now lists this device, the devices your tasks use and devices seen in the last three days, and devices nothing has used for a month drop off the list. Device names include the browser, such as "Chrome · macOS · 8FBB". A task on a device that hasn't been online for three days says so in its tag, and "Move to this device" moves it here in one click.

## 0.4.0-alpha.11 - 2026-12-07

- Follow-up messages in a chat now reuse the prompt cache across turns instead of re-reading earlier messages and tool steps uncached.

## 0.4.0-alpha.10 - 2026-12-06

- The message box starts two lines tall and grows as you type, up to its usual height, then scrolls. The end of a reply now sits right above it instead of behind a wide empty band, and the conversation stays put as the box grows or shrinks.

## 0.4.0-alpha.9 - 2026-12-06

- A group of tool steps stays open while it runs, with each step showing up as a row as it starts, and folds to its one-line summary once the reply moves on or ends. Steps no longer flash up below the folded line and vanish. A group you open or close yourself while it runs stays that way.

## 0.4.0-alpha.8 - 2026-12-06

- The models you can add to a provider now come from the provider's own server: they are fetched as soon as the key or sign-in is there, kept on the device, and refreshed with **Fetch models**, with Pi's catalog filling in names. Only when the server doesn't answer does the list fall back to the catalog, and a provider signed in with a ChatGPT plan falls back to the models a plan can use instead of the whole API list, so models like o3 no longer show up for it. Models you already added stay.

- A reply has one row of actions, after the whole reply: the short notes the agent writes between its steps no longer get their own copy and branch buttons. Copy takes the whole reply's text, and branch starts a new chat from the whole reply.

- The folded line for a group of tool steps no longer counts the steps that didn't work in red ("1 failed"): an agent moving past a page that wouldn't load is ordinary. Open the group to see each step, with a failed one still marked in red.

- Thinking goes straight into the folded line from its first word instead of showing on its own and then jumping into the tool group once tools follow, and a single tool call folds into the same one-line group as several ("1 step · read 1 page"). Thinking with no tool calls after it gets its own folded line that opens to the text.

## 0.4.0-alpha.7 - 2026-12-06

- The agent is no longer told how many tool steps it has left or nudged towards one tool over another. Its instructions are about a quarter shorter, the **Max tool steps** limit stays as a hard stop but now starts at 100 instead of 50 (one still at 50 moves to 100; any other value you set is kept), the page-reading helper is described plainly instead of "call this first", a sub-agent's full answer comes back instead of a summary of it, and the built-in Fill a form and Tidy tabs skills keep their rules and drop their step-by-step choreography.

- The model menu is shorter: reasoning effort is one row showing the current level ("Reasoning effort · Default"); click it, or press Space or Enter, to pick another level from a small list that opens above the row.

- Under an answer there is now one footer row instead of three: the Sources line sits right under the answer text, followed by a single row with copy, branch, run info and the model and time. It appears once when the reply finishes, without shifting.

- Small layout fixes: renaming a chat edits the title in place without moving it or growing the row; the model and time under an answer sit next to its buttons on one line, shortening a long model name rather than wrapping; badges on provider cards no longer break across lines in a narrow window; the Data types choice in Settings → Troubleshooting wraps onto rows instead of squeezing its labels; and "Advanced", "Sources" and other show/hide toggles line up with the text around them.
- A reply that fails because a plan, credit or quota ran out no longer says to try again in a few minutes. The notice says what ran out: a plan's usage limit (with the time it resets, when the provider says so), a workspace limit that only the workspace admin can raise, or the credit or quota of an API account such as OpenAI or OpenRouter. For a ChatGPT plan it offers **Manage usage**; the other providers get the text alone. Ordinary rate limits keep their "try again" wording.
- On the AI provider page, the models column says "Sign in to fetch more models" without pointing up or down, since the sign-in button can sit beside it, and **Withdraw permission** lines up with the field labels instead of sitting a little to the right.

- The agent keeps the two newest screenshots or images it fetched in view, enough to compare a page before and after a change, and every older one is replaced by a short note with the page and the time, so a long run no longer carries them all in every later request. It takes a new screenshot when it needs to look again, and the note says so. Pictures you attach yourself stay in the chat. This replaces keeping screenshots in view until the chat needs the room.

## 0.4.0-alpha.6 - 2026-12-05

- Hovering a chat or task in the side panel's history now highlights the whole row, actions included, in a soft accent tint, instead of drawing a second box around the title. The delete button turns red on hover again, the folded tool steps get a visible hover in the light theme, the model menu no longer leaves an empty gap under a short model list, and the provider picker in setup and the model picker in Settings look like the fields around them.
- Signing in to ChatGPT with your plan now follows you to your other devices. The sign-in syncs with your keys, encrypted with your sync passphrase like an API key, over browser account sync and WebDAV, so a device that has the passphrase is signed in as soon as it syncs, and signing out on one device revokes the sign-in and removes it everywhere. Devices share one sign-in: when one refreshes it, the new tokens go straight back to sync, and a device that finds its sign-in refused syncs first and uses the newer one before it asks you to sign in again, so two devices refreshing at once no longer sign each other out. With keys off the sign-in stays on the device that made it, and the provider page says your other devices will ask you to sign in.
- A reply that fails now says what failed and offers the one action that fixes it, in your language: **Sign in again** starts the provider's sign-in right there (then **Retry**), a refused API key opens that provider's key field, a rate limit says when to try again, and a server fault or no connection offers **Retry**. **Continue** is no longer offered where it can't work.
- The AI provider page of a plan sign-in shows where you stand at the top, and the API key field comes back when you are signed out, so "enter an API key below" always points at something. Fetching models waits for you to sign in instead of failing, and error messages no longer send you to a settings page you are already on.
- The consent line's Withdraw permission button now sits on the same line as the text it belongs to.

## 0.4.0-alpha.5 - 2026-12-05

- Adding an AI provider is quicker: a provider from the catalog lists its models in the picker right away, with no fetch first, and "Fetch models" adds whatever the server lists on top. In setup the model list shows before you test the connection, so the first model you get is the one you chose.

- The required consent checkbox is now one line beside the API key saying where chats go ("Chats send your messages, page text, screenshots and files to api.example.com"). Typing the key, signing in, or changing the base URL to another host agrees to what it says, and the key is kept at once. The line has Withdraw permission, or Agree if a provider arrived through sync or import without permission, and the side panel and smart bar still ask before the first message to such a provider.

- The smart bar's model and the helper model are now one **Fast model** in Settings → AI providers & models: it runs smart bar actions and pinned skills, reading long pages and summarizing long chats. If you had set a smart bar model and no helper model, it becomes your Fast model; if you had set both, the helper model is used for all of it. Translation and Images keep their own models.

- Recording a skill is simpler: after you stop, review the skill the model wrote and choose **Save**, or **Save and try it now** to run it once in a new tab as an ordinary chat, where the agent still asks for the inputs and before a final submit, purchase, send or delete. A saved skill is on Auto from the start, and a short card confirms the name it was saved under. The Draft and Verified marks, the check result card ("Fix the steps", "Record again from here") and "Check again" in Settings → Skills are gone. A skill you recorded earlier keeps its steps and the setting it had (switch it to Auto in Settings → Skills if you want the agent to use it on its own); its old Draft or Verified mark is ignored.

## 0.4.0-alpha.4 - 2026-12-05

- Skills can be pinned to where you use them. On the smart bar, Explain (on page text) and Improve writing and Fix spelling & grammar (in text fields) are now skills pinned by default, and any skill of yours can be pinned there too: it runs on the selected text with the smart bar's model and shows the result in the same card, with Replace and Insert in a text field. In the right-click menu, Summarize (the page, the selected text or a linked page) is a pinned skill and others can join it, running in the side panel. A new chat can show pinned skills as buttons (Summarize by default). Settings → Smart bar, Right-click menu and Skills each list what is pinned, with a picker to add more; the on/off switches for Ask, Translate, AI search and Copy stay. Your earlier choices carry over: Explain, Improve writing and Fix spelling & grammar that you had switched off stay unpinned, and so does Summarize if you had switched off both of its old menu items.

## 0.4.0-alpha.3 - 2026-12-05

- The agent now sizes what it reads by the model's real context window, which comes from the model catalog when the server does not report one (Claude Sonnet 5.5 and Opus 5.5 have a million tokens, not 128,000). Pages and tool results come back in larger pieces, up to 25,000 tokens a result on a large window instead of 5,000.

- Earlier turns of a chat are remembered in full instead of cut to a line per result, and screenshots stay in view until the chat needs the room. A new setting, **Working context** under Settings → General → Chat behaviour (200,000 tokens by default), caps how much of a long chat the agent keeps in view before it sets old tool output aside and summarizes.

- Setup no longer starts with a language step. The interface language and the language pages are translated into are chosen from your browser, and both stay in Settings → General. Setup now opens at the question whether you have used OpenBrowserAgent before.

- The Skills page no longer shows a size on every skill. The agent now reads each skill description in full, up to the 1,024 characters the SKILL.md format allows, and a warning appears only when more than 100 skills are on Auto.

- The Right-click menu page is titled like its entry in the sidebar in every language, and MCP servers no longer show their internal id as a badge.

- Answers now link the pages they rely on as ordinary links instead of numbered chips. A link to a page the agent opened or found in the chat shows the site's icon when the browser has it (Chrome and Edge; a site the browser has never visited shows its generic icon, and Firefox and Safari show the first letter of the site's name), and a link to an address the agent never saw is dotted, with a note on hover. Under an answer, one collapsed **Sources · N** row lists the pages it linked, and a source the agent only found in search results is marked as a search result. The agent keeps a list of the pages it opened or found in a chat (titles, addresses and short descriptions, read with `read source="visited"`), no longer gets a "cite as" note after each result, and picks up the pages its sub-agents read. Chats written before this change still show their numbered chips. Chrome gets the `favicon` permission to read site icons from the browser's own cache; it adds no install warning, because `tabs` and all-sites access already cover it.

- The agent no longer has to load tools before it can use them. Every tool its settings allow, including downloads, running code, developer tools, tasks, sub-agents, skills and local commands, is available from the first step, which saves a step and a model call whenever one of them is needed. MCP tools are declared the same way, except when connected servers bring more than 20 tools, or tool definitions that would take a tenth of the working context: then the agent searches and loads them with `toolSearch`, as before.

- The composer has one chip for the model and its reasoning effort instead of a model name and a separate brain button: it shows the model, then the effort when it is not Default ("claude-sonnet-5-5 · High"), and its menu lists the models with the effort levels below.

- Typing `@` in the message lists your open tabs, narrowed as you type; picking one (Enter, Tab or a click) leaves its name in the text and attaches the tab as context, like picking a skill after `/`.

- Popovers no longer run off the edge of a short side panel: they stop at the edge, and a long one scrolls.

- The built-in Ask agent is gone: there is one built-in agent, Browse. If you had Ask selected, or a task or watch that used it, you keep an agent named Ask that can still only read pages, search the web, use skills and make images, and it can be edited or deleted like your own agents. Resending a message from an old Ask chat, or a task or watch that arrives later from another device bound to Ask, still runs read-only. To get an agent that only reads, make one and turn its browser capability off.

- An agent's settings list a few capabilities instead of thirteen tool switches: read pages and the web, operate the browser, skills, sub-agents and images, connected tools, commands on this computer, chats, tasks and servers, and on Chrome developer diagnostics and page JavaScript. Each is Allow or Off, and connected tools and commands on this computer can also be **Ask**: the agent then shows the whole call and waits for your Allow once or Don't allow before each use, even by a tool that says it only reads, and a sub-agent keeps the parent's Ask. A task or other run on its own never gets an Ask capability. Agents you already made keep exactly the tools they had; a row that is only partly on says so until you set it.

- A new agent no longer shows its id as a badge or a description borrowed from the Browse agent, and the agent button in the composer shows only when there is more than one agent.

- A reasoning effort you pick for an Ollama model with levels you declared is now sent to it, the same as for other OpenAI-compatible servers.

## 0.4.0-alpha.2 - 2026-12-05

- **AI providers:** adding a provider now opens a searchable list of the providers in the Pi agent's catalog, about thirty (OpenAI, Anthropic, Google, Mistral, OpenRouter, DeepSeek, Groq, xAI, Together, Z.ai, MiniMax and more), with their addresses, models and thinking levels filled in, plus **Custom endpoint** for any OpenAI-, OpenAI Responses-, Anthropic- or Ollama-compatible server. Providers you already added keep their keys, models and addresses; DeepSeek, OpenRouter, Z.ai, MiniMax and Gemini now take their model details from the catalog, and AIHubMix and Vercel AI Gateway become plain custom endpoints with the same address. MiniMax's thinking switch no longer shows, because the catalog decides for the models it lists.

- **Sign in with your ChatGPT plan** (Go, Plus, Pro, Business) instead of an API key, and **Continue with OpenRouter**: the provider's own sign-in page opens in a tab and you approve there. ChatGPT requests then use your plan's usage ("Manage usage" opens ChatGPT's usage page); the sign-in stays on this device, is never synced or exported, and signing out revokes it. Another device that syncs the provider shows a Sign in button. OpenRouter hands the extension an ordinary API key. GitHub Copilot, Claude, Gemini and Grok plans can't be used this way: their vendors don't allow other apps to sign in with them, so use an API key.

- Tool steps in a chat now fold. Steps the agent takes one after another show as one quiet line, such as "6 steps · read 3 pages, clicked 2 elements"; click it to see each step, and click a step to see its details. The agent's own messages between steps stay in view, the step that is running stays visible while the rest are folded, and a failed step shows on the folded line. Questions waiting for your answer, generated images, downloaded files and running sub-agents stay open.

## 0.4.0-alpha.1 - 2026-12-05

- Coding agents on your computer, such as Claude Code, Codex and OpenCode, can now use OpenBrowserAgent's browser tools on your own browser, with your tabs and sign-ins. Connect them in Settings → Advanced → **Local agents**: the page finds the agents you have installed and adds OpenBrowserAgent to each with one click, showing the exact command first. Each agent can act or only read, opens its tabs in a group named after its session, and shows its steps as a chat in the side panel with a Stop button. This needs the local execution bridge's connector, version 1.1.0 or later.

- The reasoning effort menu now lists the levels the selected model supports, taken from the model catalog, instead of a fixed Low, Medium and High, so models with Minimal, Extra high or Max levels can use them. A model the catalog doesn't know offers only Default; for such a model, pick the levels it accepts under **Advanced** in its row in AI providers. A choice you made before stays stored, and a model that lacks it uses the nearest level it has.

- When an MCP tool fails on a page of a site you have open in the browser, the agent is told the tool runs on the server's side without your sign-in, and that reading the page with the browser tools uses your own session.

- Results from MCP tools are now shown to the agent as readable text instead of escaped JSON, and the pages they list become sources the agent can cite, whichever MCP server returned them. Listing MCP servers shows each tool's name and one line instead of every parameter schema; the agent can ask for one tool's full schema.

- The tab group the agent opens for a chat now follows the chat's title when it changes, for example when the generated title arrives or you rename the chat, unless you renamed the group yourself. Titles that have to be shortened, for chats, tab groups and tasks, are now cut between words and show an ellipsis, instead of ending in the middle of a word.

- Saving a page's images as a zip no longer opens a Save As dialog on pages with a long title. File names the agent saves are now kept short enough for the browser to accept them without asking where to save, and are cut between characters, not through one.

- A scheduled task can now be set to **Only look in this task**, in its form or by the agent. Its runs only read, search and report, so it starts without waiting for you to allow its agent to act. When a task does wait for your OK, the agent now says whether the task or its agent is waiting and where to click **Allow**, instead of blaming another device.

- When code the agent runs takes longer than its time limit, the agent is now told it ran over the limit and how to allow more time, instead of seeing an internal "interrupted" error. Code can also use `structuredClone` to copy data.

- The agent's list of downloads now shows what it downloaded in the current chat, with shortened links, instead of everything the browser has ever downloaded. It can still list all recent downloads when you ask.

- The agent reads data and text from sites that don't use UTF-8 (for example Chinese sites in GBK) without garbled characters: it follows the site's declared character set, falls back to the one an open page of the same site uses, and can be told the right one when nothing declares it.
- The agent can read several pages or data URLs in one step, so looking up many orders or items on one site takes far fewer steps.
- When the agent does several things on a page in one go, it now sees what each step changed, for example which pop-up appeared after hovering over which order, and it waits for pop-ups that load their content.
- The agent is told plainly when a click or key press had no effect, instead of taking a rotating banner or ticker on the page for a reaction. Picking an option in a list counts as done.
- Key presses carry the key codes that older pages listen for (Escape, F5 and the like), and Control or Command can be chosen by the system.
- The agent can hover, scroll and drag at a point on a screenshot, and scrolling moves the part of the page that actually scrolls and says when it reached the end.
- The agent no longer sees menu items that are folded away or faded out (such as a closed account menu's "Log out"), so it can't click them by mistake. It does see pictures without a description, which it can hover over, and icons that have a name.
- When a page can't be opened in a tab (for example a `data:` or `chrome:` address) or the browser stays on the old page, the agent is told so instead of being shown the old page as if it had loaded.
- Web search falls back to other parts of a result page when its main list can't be read, so a page with an AI answer or a different layout on top still gives results.
- The network recorder lists the data requests a page makes (fetch and XHR) alongside failures, can be filtered by request type or address, merges repeated console warnings into one line, and also records tabs the page opens.
- Searching a page can be limited to one part of it, matches only the page's text rather than the agent's own markup, and shows long lines around the match.
- Page edits made by the agent can be undone in one step, and unsafe parts of inserted HTML (such as event handlers) are dropped and named instead of failing the whole batch.
- Screenshots say how image pixels map to page coordinates, so clicking at a point seen on a high-resolution screenshot lands in the right place.
- File upload fields show as such, and the agent fills them with a file from the chat, the agent's workspace or a page, instead of opening the file picker on your screen.
- The agent sees and works inside embedded frames, including rich text editors (such as TinyMCE), forms and widgets from other sites, and frames nested in frames: it can read them, search them, type, click, select and upload there.
- When the agent clicks or presses keys for real, a page can no longer open the system file picker on your screen, whether it uses a hidden file field, `showPicker()`, the file-system picker or opens it a moment later.
- A screenshot taken within a few seconds of the agent clicking or typing for real no longer brings the agent's tab to the front for a moment; it is captured in the background as usual.

## 0.3.0 - 2026-11-21

0.3.0 is the third public release of OpenBrowserAgent, after 4 test pre-releases. It adds scheduled tasks and page watches and lets you teach the agent a skill by showing it once. Each pre-release's own notes are in [CHANGELOG.md](https://github.com/Lumysia/OpenBrowserAgent/blob/main/CHANGELOG.md): [alpha.1](https://github.com/Lumysia/OpenBrowserAgent/blob/main/CHANGELOG.md#030-alpha1---2026-10-21), [alpha.2](https://github.com/Lumysia/OpenBrowserAgent/blob/main/CHANGELOG.md#030-alpha2---2026-10-21), [alpha.3](https://github.com/Lumysia/OpenBrowserAgent/blob/main/CHANGELOG.md#030-alpha3---2026-11-16) and [alpha.4](https://github.com/Lumysia/OpenBrowserAgent/blob/main/CHANGELOG.md#030-alpha4---2026-11-16).

**Status:** the same as 0.2.0. Chrome and other Chromium-based browsers (Edge, Brave, Arc) are the supported target. The Firefox and Safari builds are experimental: they build and pass the shared tests, but they have not been tested on real browsers yet. Safari has no system notifications, so there task results show only on the toolbar button and in the task list.

### Install or update

- **Chrome / Chromium:** unzip `open-browser-agent-0.3.0-chrome.zip`, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked**, and select the unzipped folder. To update, replace the folder's contents and click the reload button on the extension's card.
- **Firefox (experimental):** `open-browser-agent-0.3.0-firefox.zip`. Load it as a temporary add-on from `about:debugging`.
- **Safari (experimental):** `open-browser-agent-0.3.0-safari.zip`. It needs Xcode's Safari web extension converter.
- `open-browser-agent-0.3.0-sources.zip` is the source package for store review.

### Highlights

- **Scheduled tasks and page watches** (alpha.1): have the agent do something later, every few minutes, hours or days, or daily or weekly at a set time, or watch a page and tell you when the change you describe happens. Results arrive as system notifications and a count on the toolbar button, and each run is a chat you can open. Create tasks from the new task list or from a chat with **Make this a task**, or ask the agent in words. A watch reads the page without the model and only asks it when the text changed.
- **Tasks only look by default** (alpha.1, alpha.2): they read and report, and never click or type, unless you turn on the new **Act on its own** permission for an agent. A task you ask for in a chat runs as asked; tasks and permissions that arrive by sync from another device wait for your **Allow** on this one.
- **Record a skill** (alpha.1): choose **+ → Record a skill**, do a browser task once, and the agent writes a skill from it, checks it in a new tab (asking before the final submit) and saves it. What you type is never kept, and passwords, codes and card numbers are never stored.
- **Time and dates for the agent** (alpha.2): it knows your local time, can schedule a one-time task "in 5 minutes", and the code it runs can format dates and numbers and convert time zones.
- **Steadier replies and translation** (alpha.3, alpha.4): a reply cut off by a dropped connection is sent again on its own, and page translation follows sites that swap in a new page without a full load.
- **Fixes after alpha.4:**
  - If you switch tabs just as the agent starts acting on a page, a tab that page opens no longer stays in front of the tab you switched to.
  - **Run now** on a scheduled task works right after its last run finished; before, a click while that run's notification was still on its way did nothing.

### Good to know

- **New permission: notifications.** It is used only to tell you about the results of tasks and watches you set up. The browser may ask you to accept it when the extension updates. Everything else about permissions is as in 0.2.0.
- **Sync works as before.** The sync format did not change, so there is nothing to redo and no order to update your devices in. Scheduled tasks sync with your settings, but each task runs only on the device that created it (you can change which in the task form), and what you allowed on a device stays on that device.
- Settings and data from 0.2.0 carry over unchanged. **Act on its own** is off for every agent, yours included, until you turn it on.
- You bring your own model provider and API key. Nothing is sent anywhere except the providers, MCP servers, translation engine and sync servers you choose.

Please report problems on the [issue tracker](https://github.com/Lumysia/OpenBrowserAgent/issues).

## 0.3.0-alpha.4 - 2026-11-16

- With **Translate this page** on, sites that switch pages without a full load by swapping in a new page body (blogs and docs built with Astro, Turbo and similar) now get the next page translated too, instead of leaving it in the original language.

## 0.3.0-alpha.3 - 2026-11-16

- When the connection drops while a reply is streaming (a "network error" partway through), the request is now sent again on its own, up to two more times, and the new reply replaces the cut one instead of leaving half a sentence behind. **Continue** only shows up if those tries fail too. Gemini models aren't covered yet.

## 0.3.0-alpha.2 - 2026-10-21

- A scheduled task you ask the agent for in a chat now runs as asked, without a separate **Allow** step. Tasks that arrive by sync from another device still wait for your OK.
- The agent knows the current local time and can schedule a one-time task "in 5 minutes" directly; task times it reports are in your local time. Code the agent runs can now format dates and numbers and convert between time zones.
- The confirmation before deleting a task or clearing chat history now matches the rest of the side panel: a title, a short explanation, and **Cancel** first (and focused) with the delete action at the end.

## 0.3.0-alpha.1 - 2026-10-21

- **Record a skill**: show the agent a browser task once. Choose **+ → Record a skill** in the side panel, do the task, and press **Stop**. The agent writes a skill with a name, inputs and steps, runs it once in a new tab to check it (asking you before the final submit), and saves it; you can let the agent use it automatically once the check passed. Steps show up in the side panel while you record, where you can delete them or mark what changes each time.
- Recording never keeps what you type, only which field you used, not even where the page repeats it (a search title, a heading, a link); passwords, codes and card numbers are never stored, not even as an example, and the agent's page reading hides them too. The agent does not work in a tab while you record it.
- The save card shows the instructions the skill will give the agent, and you can edit them. During the check, the agent cannot submit a form until you choose **Submit**. The step list warns when the page kept input from the recording or you worked in an embedded frame. A recording that ends because its tab closed or it went idle waits for you to write it. Settings → Skills offers **Check again** for drafts, and a verified skill becomes a draft again when its steps change.
- **Scheduled tasks and page watches**: have the agent do something later, every few minutes, hours or days, or daily or weekly at a set time, or watch a page and tell you when the change you describe happens. Results arrive as system notifications (Chrome, Firefox) and a count on the toolbar button, and each run is a chat you can open. Manage tasks in the new task list in the side panel: run now, pause, resume, edit or delete.
- Turn a request from a chat into a task with **Make this a task**, or ask the agent in words: it can list your tasks and create, change, run, pause, resume or delete them ("check this page every hour and tell me when the price drops", "move my news task to the evening"). The Ask agent cannot.
- Nothing runs on a device that you did not allow there: what the agent creates or changes, and tasks or agent permissions that arrive by sync from another device, wait for your **Allow** in the task list (or on the agent's step in the chat).
- Watches read the page without the model and only ask your model when the watched text changed, so an unchanged page costs nothing. Pick the part of the page to watch, or watch its main content.
- Tasks only look by default: they read, search and report, and never click, type or change anything. A new agent permission, **Act on its own**, lets an agent you choose act in its tasks; it is off for every agent.
- A watch tells you once when its condition comes to hold, not on every check while it keeps holding. A task that needs your answer, or fails three times in a row, pauses and tells you; checks while you are offline do not count as failures. One setting pauses every task.
- Task definitions sync with your settings, and each task runs only on the device that created it (you can change which).
- New browser permission: notifications.

## 0.2.0 - 2026-10-18

0.2.0 is the second public release of OpenBrowserAgent, after 25 test pre-releases. It adds page and video subtitle translation, a guided setup, a toolbar menu and a smart bar dictionary, makes the agent better at real pages, and reworks sync and settings. Each pre-release's own notes are in [CHANGELOG.md](https://github.com/Lumysia/OpenBrowserAgent/blob/main/CHANGELOG.md).

**Status:** Chrome and other Chromium-based browsers (Edge, Brave, Arc) are the supported target. The Firefox and Safari builds are experimental. They build and pass the shared tests, but they have not been tested on real browsers yet.

### Install or update

- **Chrome / Chromium:** unzip `open-browser-agent-0.2.0-chrome.zip`, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked**, and select the unzipped folder. To update, replace the folder's contents and click the reload button on the extension's card.
- **Firefox (experimental):** `open-browser-agent-0.2.0-firefox.zip`. Load it as a temporary add-on from `about:debugging`.
- **Safari (experimental):** `open-browser-agent-0.2.0-safari.zip`. It needs Xcode's Safari web extension converter.
- `open-browser-agent-0.2.0-sources.zip` is the source package for store review.

### Highlights

- **Page translation**: translate a whole page from the toolbar menu, the translate button on the page edge, the right-click menu or a keyboard shortcut. The translation sits under each paragraph (or replaces it), with the page's font and layout kept; menus, buttons, names and dates stay as they are. Engines: the browser's on-device translator (the default), your AI model, or Google's or Microsoft's free translation.
- **Video subtitles**: each subtitle line shows with its translation under it, on any site, also in fullscreen, from the video's tracks, the caption files a player loads or captions it draws. Turn it on for every video in Settings or for one video from its right-click menu, and set the background, colours, font and size with a live preview.
- **Guided setup** on install: languages, an AI provider (or a sync code from another device), what to add to web pages, and your keyboard shortcuts. Returning users connect sync instead and skip the rest.
- **Toolbar menu**: the toolbar button opens a small menu for the current site (translate it, the smart bar on this site, video subtitles, "Translate into") and a button to open the side panel. Ctrl+Shift+Y (Command+Shift+Y on Mac) opens the side panel directly.
- **Smart bar dictionary**: translating a single word or short phrase shows a dictionary entry with the meaning on this page first. One "Translate into" language is used by page translation, subtitles and the smart bar.
- **A more capable agent**: it sees what changed after each click or typing, notices covered buttons, read-only and invalid fields, and pages that are still loading; it can search inside long pages and files, take enlarged screenshots of one element, download files, run JavaScript in a sandbox to compute or parse data, record a tab's failed requests and console errors while you reproduce a problem (credentials removed), and stays on its own tab while it works.
- **Sync in groups**: settings always sync; API keys (encrypted with a sync passphrase), chats and files each have one switch. A sync code connects another device in one paste, and a broken sync file on the server is rebuilt instead of failing.
- **Simpler settings**: one Models table picks the model for chat, helper tasks, the smart bar, page translation and images; named AI providers such as DeepSeek or OpenRouter can be added straight from the list; recommended MCP servers are added with one click.
- **A new look**: one set of design tokens throughout, pride themes, holiday touches, a frosted message box, and the tabs and files sent with a message shown as small tags under it.

### Good to know

- **Sync users, update every device.** The sync format changed in this version (see 0.2.0-beta.9). The first sync from 0.2.0 replaces the old data on the server with that device's, so update and sync the device with the most data first, then the others. Older versions stop syncing with the new format. Your data on each device stays as it is.
- Settings and data from 0.1.0 carry over; nothing needs to be set up again apart from turning sync's keys, chats and files switches back on.
- Page translation with the built-in translator, Google or Microsoft keeps your AI provider out of it; Google and Microsoft receive the page text. See [Permissions and privacy](https://github.com/Lumysia/OpenBrowserAgent/blob/main/docs/permissions-and-privacy.md).
- You bring your own model provider and API key. Nothing is sent anywhere except the providers, MCP servers, translation engine and sync servers you choose.

Please report problems on the [issue tracker](https://github.com/Lumysia/OpenBrowserAgent/issues).

## 0.2.0-beta.25 - 2026-10-18

- In Settings > Page translation > Subtitle style, the translation and original colours can now be any colour: pick one, type or paste its hex code, or choose gray or your theme colour. A colour that may be hard to read on bright video is pointed out. New installs start with white subtitles on a lighter 30% box; your current style stays as it is.

## 0.2.0-beta.24 - 2026-10-18

- In the side panel, the tabs, files, selected text and elements sent with a message now show as small one-line tags right under your message, in its colours. Pointing at one shows its full title and site (or file size); clicking a tab brings that tab to the front, and "+N" shows the rest. A file no longer stored on this device is struck out, also when the message's other files are still there.

## 0.2.0-beta.23 - 2026-10-18

- The built-in translator no longer hands pages or subtitles it can't translate to the AI model: it says so on the page and asks you to choose another engine in Page translation settings. The Translation model in Settings > AI providers & models is used only with the AI model engine.
- In bilingual page translation the translation sits a little closer to its original again (0.3em instead of 0.5em), and the space before the next pair is 0.7em instead of 0.75em.

## 0.2.0-beta.22 - 2026-10-18

- In Settings > AI providers & models, the Translation model can't be changed while page translation uses Google or Microsoft, which don't use a model; pointing at it explains why and where to change the engine. With the built-in translator, it says the model is used for pages the built-in translator can't translate.
- In bilingual page translation each translation sits a little further from its original and has a little space after it, so original and translation read as a pair, set apart from the next one, even in lists and paragraphs without spacing of their own. Menus, tables and other compact parts of the page keep their spacing.
- The guided setup sits a little above the middle of the window, with Back and Next right under each step instead of at the bottom of the window. A step taller than the window still scrolls, with the buttons in view.
- With the built-in translator, subtitles of a video in another language are now translated on sites whose own language is the one you translate into (such as an English video on YouTube in Chinese), instead of showing the original line again as its "translation".
- In Settings → AI providers & models, a model choice that no longer matches a configured model now shows as Off (Images) or "Same as chat model" instead of an empty box, the Images choice lists image models too, and deleting a model also clears every feature set to use it.

## 0.2.0-beta.21 - 2026-10-17

- The agent can record a tab's failed network requests, console errors and warnings, uncaught errors and WebSocket connections while a problem is reproduced (for example a login that fails, even across reloads), and then look at one request's headers and response. Cookies, passwords, tokens and other credentials are always removed before the AI model sees them. Chrome shows its "being debugged" bar while recording, which ends with the agent's reply.
- The agent can search inside a long page, file, attachment or saved result for a word or pattern and jump straight to each place it appears, instead of reading the whole thing piece by piece.
- After clicking or typing, the agent is told separately whether the page went to a new address, whether it is still loading, and what changed on screen, so it no longer reads "no visible change" right after opening a new page and waits for the page to load instead.
- Icon-only links and buttons without a label now show the agent a name taken from their tooltip, the icon or image inside, or where the link goes (such as /config/integrations), marked as a guess, so it can tell them apart and pick the right one.
- When the agent's tools can't do or see something a task needs, it now says so plainly and early, with what you can do instead, rather than implying it checked.

## 0.2.0-beta.20 - 2026-10-17

- Translated video subtitles have a lighter background, so more of the video shows through, and a new Subtitle style group in Settings → Page translation lets you set how see-through the background is, the colors of the translation and the original, the font and its size, and whether the original line shows, with a preview. Changes apply to subtitles on screen right away.

## 0.2.0-beta.19 - 2026-10-17

- A dropdown list too long for the window, such as Translate into in the toolbar menu, now shows a scrollbar, so it's clear there are more choices.
- Translated video subtitles no longer show the video player's tooltips (such as "Mute" or "Settings" when you point at its buttons) as subtitle lines. On a video without captions turned on you now get the note asking you to turn on the player's captions instead.
- With the player's own captions turned on (for example CC on YouTube), translated video subtitles now hide the player's captions while they show, so the two no longer overlap. The player's captions come back when you stop translating.
- For automatic captions that come a few words at a time (such as YouTube's), the original line in translated video subtitles now shows its words as they are said instead of the whole sentence ahead of the speech. The line keeps its place while words appear, and the translation shows in full as soon as it is ready.

## 0.2.0-beta.18 - 2026-10-16

- Buttons, cards, menus, fields and switches now clearly react when you point at them, in the guided setup and everywhere else, in light and dark mode. Choice cards in setup light up and lift slightly, the chosen one included, and the chosen card stays clearly marked while you point at another; with "Reduce motion" on they don't move.
- Guided setup no longer leaves an empty AI provider behind: if you pick a provider type and then go back, skip the step, or set up through sync instead, the empty provider is removed. A provider you filled in stays. Empty providers left by earlier versions can be deleted in Settings → AI providers & models.
- After clicking or typing on a page, the agent now also sees text that appeared or changed in view, such as a quiz question, a score or a countdown, instead of being told nothing changed. Clocks and timers that tick on their own are shown once and no longer count as a change.
- The agent no longer clicks buttons hidden under a banner or overlay, which a person couldn't click either. It is told what covers the button so it can close the banner first, and it clicks the visible part of a partly covered button.
- When a page redraws a button the agent was about to click (for example a calendar after "Next month"), the agent now uses the identical button that replaced it instead of stopping, and says so.
- The agent now sees which form fields are read-only, required or marked invalid, and the kind of field (such as a date), so it picks the right way to fill them in.
- The agent can look at the visible part of the page right after clicking or typing, in the same step, which saves time on timed tasks.
- The agent can take a screenshot of a single element or part of the page, enlarged up to 4 times, to look at small details such as a chart or a small icon.
- The agent knows how many tool steps it may use and is reminded when few are left, so it keeps room to check its work and answer instead of being cut off.

## 0.2.0-beta.17 - 2026-10-16

- The side panel's message box is now frosted glass: the panel's colours show through it softly. With "Reduce transparency" turned on in your system, it stays solid.
- The glow around the side panel's message box now fades in and out when you click into it or leave it, instead of switching on and off at once.
- The selected option in button groups (such as Auto, Manual and Off) no longer looks like it has a double border, including in right-to-left languages.
- No more doubled lines: the agent's question options are soft tiles inside the question card, with a check on the ones you picked; the agent icon picker is a grid of icons without lines between them; an opened model row has a single line under its header; and in dark mode, cards, button groups and settings rows have a single edge.
- Settings → General starts with Language, followed by Translate into.
- Settings: the "Enable image generation" switch is gone. Choose a model in the Images row of the Models table to let the agent create images, or "Off" to turn it off. Your current setting carries over: if image generation was on without a model, your chat model is now chosen there.
- Settings: the video subtitles switch is now called "Translate video subtitles automatically", since you can still translate any video from its right-click menu while it is off.
- Chat history fills the side panel again instead of a narrow centred column.

## 0.2.0-beta.16 - 2026-10-16

- Token counts show in K and M (128K, 1.2M) in every language.
- **Toolbar menu**: once setup is finished, clicking OpenBrowserAgent's toolbar button opens a small menu instead of the side panel. It shows the current site with tiles to translate the page (click again for the original), turn the smart bar on or off for the site, and translate the subtitles of the page's video (greyed out with the reason where it can't work), your "Translate into" language, and a large "Open side panel" button. The gear opens Settings.
- Ctrl+Shift+Y (Command+Shift+Y on Mac) still opens the side panel directly; it is now its own shortcut, "Open the side panel". The toolbar button's shortcut opens the menu and has no key by default. If you had changed the toolbar button's key, that key now opens the menu, and Ctrl+Shift+Y is set for the side panel only if it is still free.
- The toolbar button's right-click menu no longer has the page items (translate, Translate into, translate button and smart bar on this site, subtitles); they are in the toolbar menu now. The translate button for a site is turned on or off in Settings.
- The side panel shows more of the model's thinking, also between tool calls: Claude models that think by default show a summary of it instead of an empty block, Gemini shows its thoughts, and OpenAI Responses models show reasoning summaries at the default effort. The Reasoning effort setting now also applies to Anthropic and Gemini models.
- On tasks with several steps, the assistant now says in a short sentence what it is about to do or what it found between stages, before giving the full answer.

## 0.2.0-beta.15 - 2026-10-15

- The side panel no longer has the "This page" row; its switches move to the toolbar button's menu.
- Settings: the image generation card no longer sits tight against its bottom edge.
- Guided setup: each step is centred vertically in the window.

## 0.2.0-beta.14 - 2026-10-15

- Tooltips close when the pointer moves quickly from the side panel or settings into the web page.

- Image generation: the AI picks the image size for each request; the Image size setting is gone.
- Settings: the sidebar lists every page, with Agents, Skills, Translate, Smart bar, Right-click menu, MCP servers, Local execution bridges and Troubleshooting shown under their group instead of in tabs at the top of the page. Each page now starts with what you change most often and ends with what you set once: Translate starts with the translation engine and display, Smart bar's site lists and Sync's copy/paste code (now under "Sync code") come last. Outline buttons, badges and expand arrows are easier to see.
- After pasting a sync code on the Sync page, the form now just says it connected instead of showing a "Connect and sync" button that did nothing more.
- The keyboard shortcuts list no longer has an on/off switch for "Translate this page or show the original". To turn that shortcut off or change it, use the browser's shortcut settings ("Change shortcuts"), as for the other shortcuts. If you had turned it off with the switch, the shortcut works again until you remove its key there.
- The keyboard shortcuts list (setup's last page and Settings → General) names every shortcut in the extension's language, not the browser's. When opening the side panel has no shortcut, the list says how to pick one (for example Ctrl+Shift+Y).
- **Setup for returning users**: after the language, setup asks whether you've used OpenBrowserAgent before. "I use it on another device" connects sync (paste a sync code, browser account sync, or WebDAV), asks for your sync passphrase if your API keys are encrypted, shows what arrived (AI providers, agents, chats and more) and skips the AI provider and web page steps. Each step goes on by itself once its work is done, and while something runs the Next button says what is happening. If sync can't connect or brings no AI provider, you can try again or set up as a new user. The small sync code link on the AI provider step is gone.
- "Open side panel" at the end of setup now closes the setup tab, and a setup started with "Run setup again" goes back to your Settings tab.

## 0.2.0-beta.13 - 2026-10-15

- **Guided setup**: installing OpenBrowserAgent opens a setup with one thing per step and Back / Next: your languages (the extension's and "Translate into"), an AI provider (with "Test connection" and a model to pick, or a sync code from another device), what to add to web pages (translate button, smart bar on selected text, video subtitles), and a last page with your keyboard shortcuts and "Open side panel". Every step can be skipped.
- Until setup is finished (its last page reached, or an AI provider with a model set up, also through sync), the side panel doesn't open: the toolbar button, its shortcut and the "Ask" items in the right-click menu and the smart bar open the setup where you left off instead. The side panel's setup card is gone; with no AI provider later on, the side panel shows a single "Add AI provider" link.
- Settings → General has "Run setup again", which opens the setup at its first step.
- Page translation no longer skips paragraphs in Japanese and other languages written without spaces when they contain a number: such paragraphs were taken for a number and left untranslated.
- The translate button on the page edge no longer flickers in and out when the pointer rests against the side of the screen; it now stays out until the pointer leaves it.
- An AI provider of the "(or compatible)" kinds (OpenAI, OpenAI Responses, Anthropic, Ollama) asks for its Base URL first, next to the API key, instead of under "Advanced": that's where you say which server you use. Named services such as DeepSeek or OpenRouter keep their Base URL under "Advanced".

## 0.2.0-beta.12 - 2026-10-15

- **Keyboard shortcut for the side panel**: Ctrl+Shift+Y (Command+Shift+Y on macOS) opens the side panel. The key suggested before was one the browser keeps for itself, so the side panel had no shortcut. If the key isn't set after the update, or another extension has it, pick one in the browser's shortcut settings.
- **One "Translate into" language**: Translate in the smart bar and its dictionary entries now use the same language as page translation and video subtitles (Settings → Page translation → "Translate into"), instead of the extension's language. Nothing changes while "Translate into" is left at the extension's language.
- The translate button on pages now only shows on pages that aren't already in your "Translate into" language (judged from the language the page declares and, where the browser can tell, from its text). On a page it can't tell, it still shows. The keyboard shortcut and the right-click menu still translate any page, and the button comes back on a translated page to show the original.
- **Right-click the toolbar button** for the current page: translate it or show the original, pick the "Translate into" language, turn the translate button or the smart bar on or off for the site, and turn translated subtitles on or off when the page has a video. Clicking the button still opens the side panel.
- **"This page" in the side panel**: a small line under the top bar with the same switches for the page you're on: translate it, the translate button and the smart bar on this site, and translated subtitles when the page has a video. Collapse it with "This page".
- The right-click menu on selected text names it: "Ask about “…”", "Translate “…”" and "Search the web for “…”". "Translate “…”" shows the smart bar's translation (or dictionary entry) right there, also when the smart bar is turned off. "Summarize this page" and "Copy as Markdown" no longer show on a selection, and "Ask or act on this page" is now "Ask about this page".
- Adding a recommended MCP server tests it and turns it on in one step; if the test fails it stays off with the reason shown.
- Settings → Local execution bridges shows the installer command with this extension's ID already in it. Paste what the installer prints, and the bridge is added (or updated) and tested; no more copying the host name, shell config ID and secret by hand.
- A video's right-click item reads "Hide translated subtitles" while its subtitles are translated.
- With the smart bar set to "Only with the shortcut", its settings show the current key (or that none is set) and a "Change shortcut" button.
- The sync button in the side panel's header shows only while sync is on, and the smart bar's settings show only the site list its mode uses (blocked or allowed sites); the other list keeps its sites.
- **Settings in six pages instead of eleven**: General, AI providers & models, Agents & skills, On pages (Translate, Smart bar, Right-click menu), Sync, and Advanced (MCP servers, local execution bridges, and Troubleshooting, formerly Debug). Links and bookmarks to the old pages open the right tab. General now starts with the "Translate into" language and lists every keyboard shortcut with one "Change shortcuts" button (the page translation shortcut's switch moved there); chat options such as auto scroll and max tool steps are folded under "Chat behavior". One Models table picks the model for chat, helper tasks, the smart bar, page translation and images; each uses the chat's model until you pick another, images included. Rarely changed options (image size, translating menus and buttons, saved translations) are under "Advanced".
- "Clear all chats" asks first and says that pinned chats are deleted too, and deleting an agent asks first and says its workspace goes with it. A new agent or skill opens right away. The "New Chat" button above the message box is gone (the one in the header stays), and "Add new tab" in the "+" menu is now "Add open tabs…".
- **Simpler AI providers**: DeepSeek, OpenRouter, Z.ai, AIHubMix, Vercel AI Gateway and Minimax can be added straight from the list, and the kinds of service have plainer names ("OpenAI (or compatible)", "Anthropic (or compatible)", "Google Gemini", "Ollama (local)"). The OpenAI Responses API is now an "API style" of an OpenAI provider. Base URL, thinking switch and a model's context length are under "Advanced". Provider changes save as you make them, with no Save button; the API key is saved once you allow sending content to the provider.
- **Synced API keys ask for the passphrase**: on a device that joins sync (with a sync code or by hand) while your API keys sync encrypted, you're asked for your sync passphrase right after connecting, with "Skip for now"; a wrong one says so. Until it's entered, the side panel shows "Your API keys are synced but locked" with a field to enter it, and a chat that needs a locked key says so instead of failing with "401". The passphrase field is also at the top of the Sync page.
- **Simpler Sync page**: one choice, "Off / Browser account / WebDAV", instead of two switches; the WebDAV fields show only when you choose it, and it starts syncing once the server answers. "What syncs" shows once below the choice while sync is on, with what the chosen backend can't hold marked. You can now paste a sync code from another device on the Sync page too (its sync choices replace this device's), and "Copy sync code for another device" sits at the top of the page while you sync with WebDAV.
- **Setup on install**: installing OpenBrowserAgent opens a setup page where you add an AI provider first. The side panel's setup card is shorter too: add an AI provider, or follow "Already use OpenBrowserAgent on another device? Paste a sync code". The language step (the interface already follows your browser's language) and the "Send your first task" step are gone.
- Live chat and bullet comments flying over a video are no longer translated as its subtitles. Subtitles that start by themselves now only use the subtitles a video or its player provides; for captions a player only draws on the video, start them from "Translate subtitles" in the video's right-click menu.

## 0.2.0-beta.11 - 2026-10-15

- **Translate video subtitles everywhere**: turn on "Translate video subtitles" in Settings → Page translation, and every video with subtitles shows each line with its translation under it by itself, on any site, including the first captions a player loads (no need to turn the player's captions off and on again). "Translate subtitles" in a video's right-click menu turns them off or on for that video. The switch is off by default; while it is off, the menu and "Translate this page" translate subtitles as before.
- The small subtitle button on the corner of videos is gone, with its setting; the switch above and the right-click menu replace it.
- Translated subtitles stay over the video when the window or the player changes size, also while the video is paused, and move with it when you scroll instead of catching up a moment later; before, they could hang past the player's edge or below it. They are also smaller, with the original line a little smaller than its translation.
- Subtitles of players embedded from another site, and of caption files a site serves as plain files (without saying they are subtitles), are translated too. A player's preview pictures over the seek bar and annotations such as a site's watermark are no longer taken for subtitle lines; ruby readings over words are left out of the line.
- Page translation translates more of the page's content: questions and sentences in buttons, tabs and quiz choices, dialogs (also cookie and sign-in prompts), headings and text in a page's header and footer, tables of contents, columns fixed beside the article, link titles written in title case, titles with a number such as "Ep 12: The End", boxed lists of headlines, and carousel slides once they show. A button inside a sentence stays in it, so the sentence is translated whole. Short labels such as menu items, "Log in" and "Accept", names, dates and prices still stay as they are unless you turn on translating menus and buttons.
- A question the assistant asks in the side panel can always be answered while it waits, also after a step that failed; writing in the message box instead sends your message as the reply. A question nothing waits for any more (the response was stopped or ended) shows as not answered, instead of "Asking a question" with options you couldn't click.

## 0.2.0-beta.10 - 2026-10-15

- **Translate button on pages**: a small button on the edge of web pages translates the page or shows the original. Drag it to any edge of the window; it stays where you put it on every site. Point at it to hide it on that site or everywhere; Settings → Page translation lists the sites it is hidden on.
- **Keyboard shortcut for page translation**: Alt+A (Control+Shift+A on macOS) translates the page or shows the original. Change it in the browser's shortcut settings, or turn it off in Settings → Page translation.
- Translate in the smart bar now writes a word's dictionary entry in your language every time (in English when the word is already in your language); before, the first try often came back in the page's language.
- Removed the "Diagnostic logging" switch in Settings → Debug: it no longer did anything. Its stored setting is cleared on update.
- Links you open in a new tab from a translated page are translated too, like the next pages in the same tab.
- The browser's built-in translator leaves text that is already in your language as it is, also on pages that mix languages (such as a feed with posts in several languages); before, it could garble it.
- With the browser's built-in translator, short titles such as a name with a version number are translated like the rest of the page. Before, one it took for another language could stop it from translating the page and hand it to the AI model, or leave the titles and the cards after them untranslated. A text in a language it can't translate no longer takes the texts around it down with it.
- A teaser that ends in a "Read more" the page sets on a line of its own gets its translation right under the teaser, and "Read more" its own; before, the translation came after "Read more" and repeated it.
- Page translation translates buttons that hold the page's content, such as the questions of an FAQ and the titles of sections that open and close, with the translation under the title inside the button. Short buttons such as "Log in" still stay as they are unless you turn on translating menus and buttons.
- An MCP server or bridge test error saved by an earlier version no longer repeats "Server test failed" or "Bridge test failed" in front of the reason.
- Skills you picked are highlighted in the skill list, like the chosen model and agent.
- When a page the agent works on opens a new tab, your tab now always comes back to the front; before, it sometimes stayed on the new tab.
- A download's progress in the side panel shows its percentage the way the extension's language writes it (such as "42 %" in German and French).
- A model that refused images or mid-chat tool updates once is sent requests without them from the start in later chats, instead of failing first each time; editing the model in Settings lets it try again.
- Loading the model list of an Anthropic or Gemini provider now shows all of its models, not only the first page.

## 0.2.0-beta.9 - 2026-10-14

- **Translated video subtitles**: choose "Translate subtitles" in a video's right-click menu or press the small button on its corner, and its subtitles show the original line with its translation under it, also in fullscreen; "Translate this page" translates the subtitles of the page's videos too. It works with the video's own subtitle tracks, the caption files a player loads and captions a player draws on the video, on any site.
- **Sync in groups**: settings always sync, including AI providers, agents (with their `MEMORY.md` and `USER.md`), MCP servers and skills. Keys, chats and files each have one switch. Files (skill files, other workspace files, chat attachments) sync on WebDAV only; where they don't sync, agents and skills say so instead of looking empty. Local execution bridges no longer sync.
- **Encrypted API keys**: API keys and MCP request headers sync only when you turn on keys and set a sync passphrase. They are encrypted on your device; every other device asks for the passphrase once.
- **Set sync up again after updating**: the sync format changed. The first sync replaces the old data on the server with this device's; check the Sync page to turn keys, chats and files on again. Your data on each device stays as it is. Update all devices: older versions stop syncing with the new format.
- **Recovery from a broken sync file**: if an upload stops halfway and leaves the server's sync file empty or damaged, the next sync rebuilds it from the previous copy and your devices' data, and shows a note, instead of failing every time. Two devices saving at the same moment on a server that locks files during uploads (such as Koofr) no longer fail with "Locked".
- Skills are limited to 96,000 characters of files, like an agent's workspace.
- The side panel has one background from top to bottom; the line and the separate band behind the message box are gone.
- The send button no longer flickers when the pointer moves over it.
- After "Translate this page", the next pages you open in the same tab are translated too, on any site, until you reload the tab or choose "Show original".
- **Page translation uses the browser's on-device translator by default**: it is fast and keeps the text on your device. Where the browser has none (Firefox, Safari, older Chrome) or can't translate a page's language, the page is translated with your AI model instead and a note says so. If you have changed settings before, your page translation engine may stay as it was; choose "Built-in translator" in Settings → Page translation to use it.
- A response that ends early now says so under it: cut off at the model's output limit, stopped, or the error it ended with (shown once, no longer next to a second copy of the response), with a Continue button on the latest one. The chat export includes how each response ended, the model is told when an earlier response was cut off, stopped responses keep their token usage, and model calls no longer count the earlier messages of the chat. Models Pi knows get their full output limit.
- Page translation covers more of the page: with the browser's built-in translator, a text it refuses no longer leaves the rest of its group untranslated (such as a list of links under a heading); headings and paragraphs on sites with tightly set type show their translation under them instead of only on hover; headings that animate word by word are translated once, not twice; and headings and paragraphs that some sites wrap in layout-less elements are no longer skipped.
- Local commands run for as long as the execution bridge's timeout says (2 minutes unless you change it, at most 30), and the agent is told that same limit; before, the agent was told 10 minutes while the bridge stopped commands earlier. Update the bridge (`npx openbrowseragent-local-execution-bridge@1 update`) so a failed bridge test names the exact setup step to fix.
- The extension starts in your browser's language when it supports it: a browser set to French, German, Japanese, Spanish, Portuguese, Korean or Chinese (Hong Kong, Macao, Singapore) no longer gets English, and the settings show the language in use.
- **Recommended MCP servers**: the keyless search servers (Exa, Parallel, TinyFish, Firecrawl) are now a list of recommended servers that you add with one click, instead of being in every list. The ones you already have stay, and every MCP server can now be deleted; a deleted recommended server is offered again.
- Sources from MCP tools work with any server: they come from the links a server marks as results (resource links, structured results, or a link on its own line) instead of one search server's text format.
- Saving a page's images finds CSS background images on any element (not only common containers) and takes the image the browser chose from `srcset`; images keep their real file extension.
- Files of any text type (code, logs, `+json`/`+xml` formats) are read and attached as text.
- Bridge test errors the extension knows (bridge not found, no host name, no answer in time) are shown in your language.
- Page translation with your AI model reads each part of the page in context: the model is told the page's description, the section heading above the text, the sentence just before it and whether a text is a heading, button, menu item, label or caption. Short labels and buttons come out shorter and more natural, and smaller models translate more cleanly (fewer untranslated or repeated originals). Translations cached by earlier versions are made again once.
- Model names containing “/” (such as OpenRouter’s `vendor/model`) show whole in the model menus, every model picker in Settings shows models the same way, and the model named under an answer is the one that actually answered.
- “Reset built-ins” and “Reset defaults” on the Agents page ask for confirmation first, like deleting a skill.
- "Fetch models" in Settings asks for permission to send to a provider's server first, like "Test model", since the request carries your API key. Gemini's key is sent in a header instead of the address.
- Settings and the side panel tell the browser their language, so screen readers and hyphenation follow the UI language.
- Sync backends on the Sync page show the name you gave a WebDAV backend and a line on what each kind of sync is, instead of the same title twice. First-run setup names the WebDAV option in your language and saves the server details only when you connect.
- Settings text fields for agents, MCP servers and local execution bridges save when you leave the field instead of on every keystroke, and deleting an MCP server or bridge asks first. Test errors and import errors show in your UI language, also after you change it.
- “Test model” in AI provider settings sends its request the same way chats do (so it checks the connection chats actually use), asks for permission like other requests, and shows a check mark when it passes.
- Mermaid diagrams in answers are drawn in the side panel instead of by mermaid.ink, so diagram text no longer leaves your device; they follow the theme, and a diagram that can't be drawn shows its source.

## 0.2.0-beta.8 - 2026-10-14

An eighth pre-release of 0.2.0.

- **Faster dictionary, smart bar and page translation with thinking models**: quick requests ask for the least thinking the model supports (taken from the model catalog, or a new per-provider "thinking switch" for OpenAI-compatible servers). If a model still thinks, the smart bar says "Thinking…" instead of staying blank. On a local server, page translation sends one batch at a time and smart bar requests go first.
- **Run code**: the agent can run JavaScript in a sandbox (QuickJS) to compute, parse CSV or JSON and transform data. The sandbox has no network, no page access and no extension APIs, with time, memory and output limits.
- **Page translation and the smart bar follow general rules only**: code views, cookie notices, icons, rich editors and labels are recognised from page structure rather than from particular websites' names, and rules no longer assume English text. The smart bar is no longer blocked on one site by default; it simply stays hidden when nothing on the page can be selected.

To install, unzip the Chrome package and load it from `chrome://extensions` with Developer mode on.

## 0.2.0-beta.7 - 2026-10-14

A seventh pre-release of 0.2.0.

- **Page translation that keeps the page tidy**: menus, tabs, buttons, dates, names and icons stay as they are; each translation goes where it reads well (under the paragraph, after a short label, or on hover only where showing it would break the layout); news headlines show their translation under them; translations line up with the original and use its font. "Translation only" swaps the text in place. On-screen text is translated first, and the AI model keeps names consistent across a page. A first click on "Translate this page" now always starts.
- **The agent stays on its own tab**: what it opens and works in doesn't take over the tab you are reading.
- **Ask before sending to a remote AI provider**: the first time content goes to a provider's server, you are asked once per address (local and LAN addresses never ask); you can withdraw it in Settings.
- **Calmer auto-scroll**: scrolling up a little while an answer streams stops following, and the end of the answer no longer pulls you down.
- **Clearer names**: "AI provider" throughout, and every API type reads "…-compatible" (Gemini, Ollama, OpenAI Responses too). The sync section now says which settings always sync.
- Page notes such as "Copied as Markdown" use the extension's own look.

To install, unzip the Chrome package and load it from `chrome://extensions` with Developer mode on.

## 0.2.0-beta.6 - 2026-10-14

A sixth pre-release of 0.2.0.

- **Translate whole pages**: "Translate this page" in the right-click menu shows the translation under each paragraph (or only the translation) and "Show original" restores the page. Engines: your AI model, Chrome's built-in translator, or Google or Microsoft (free). Settings → Page translation.
- **Downloads**: the agent can download files (also ones that need you to be logged in), save what it made to your device, wait for a download a click starts, and tells you where each file is. Each file has a "show in folder" button.
- **Everything in your language**: tool steps read as plain summaries ("typed 2 fields, clicked 1"); errors, sizes, counts, dates and default names follow the interface language.
- **Clearer tool results for the agent**: it reads long pages with extract instead of twice, cites sources by the right ids, and gets exact counts and receipts from find, workspace, skills and devtools.

To install, unzip the Chrome package and load it from `chrome://extensions` with Developer mode on.

## 0.2.0-beta.5 - 2026-10-14

A fifth pre-release of 0.2.0.

- A right-click menu: ask about or act on the page, summarize it, search the web about it or about the selected text, summarize a linked page, or copy the page as Markdown. Each item can be turned off in Settings → Right-click menu.
- The smart bar's Summarize is replaced by AI search, which asks the agent in the side panel to search the web about the selection.
- Text sent to the side panel from a selection shows as a card next to the page, not as a quote in the message box.
- Read aloud reads each part in its own language, with a matching voice.
- Interface text can no longer be selected by accident; messages and other content still can.
- The smart bar's close menu no longer highlights its first item when opened with the pointer.
- Theme flag swatches show their tooltip on hover again.

To install, unzip the Chrome package and load it from `chrome://extensions` with Developer mode on.

## 0.2.0-beta.4 - 2026-10-14

A fourth pre-release of 0.2.0.

- Smart bar icons no longer jump by a pixel when the bar opens under the pointer. They still highlight on hover.

To install, unzip the Chrome package and load it from `chrome://extensions` with Developer mode on.

## 0.2.0-beta.3 - 2026-10-14

A third pre-release of 0.2.0.

- **Dictionary on Translate**: translating a single word or a short phrase now shows a dictionary entry instead of a one-line translation. It has the pronunciation, part of speech, the meaning on this page first, other meanings, examples with translations, and synonyms or collocations. It works in every UI language and uses the model you already set for the smart bar. Explain and longer selections are unchanged.

To install, unzip the Chrome package and load it from `chrome://extensions` with Developer mode on.

## 0.2.0-beta.2 - 2026-10-13

A second pre-release of 0.2.0.

- Holiday badges and confetti now follow your theme color instead of using the same color in every theme.
- Built-in MCP servers (Exa, Parallel, TinyFish, Firecrawl) can be turned off but no longer show a Delete button. Deleting one only brought it back and made another server look expanded.

To install, unzip the Chrome package and load it from `chrome://extensions` with Developer mode on.

## 0.2.0-beta.1 - 2026-10-13

A pre-release of 0.2.0, for testing before it goes to the Chrome Web Store.

- **New look**: the stylesheets are rewritten on one set of design tokens. Floating panels share one shadow scale, so the smart bar has a proper shadow again, and every earlier animation is still there.
- **Pride themes**: rainbow, trans, lesbian, bi, pan, nonbinary and ace, under General settings. Their soft colors come from each flag.
- **Holiday touches** on well-known days. They use only your device's date, and you can turn them off in settings.
- Counts now use the right plural form in every language.

To install, unzip the Chrome package and load it from `chrome://extensions` with Developer mode on. Firefox and Safari builds are still experimental.

## 0.1.0 - 2026-10-13

First public release of OpenBrowserAgent: an AI side panel that reads pages, does research, and works through browser tasks with you, using your own model providers.

**Status:** Chrome and other Chromium-based browsers (Edge, Brave, Arc) are the supported target. The Firefox and Safari builds are experimental. They build and pass the shared tests, but they have not been tested on real browsers yet.

### Install

- **Chrome / Chromium:** unzip `open-browser-agent-0.1.0-chrome.zip`, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked**, and select the unzipped folder. A Chrome Web Store listing is on the way.
- **Firefox (experimental):** `open-browser-agent-0.1.0-firefox.zip`. Load it as a temporary add-on from `about:debugging`.
- **Safari (experimental):** `open-browser-agent-0.1.0-safari.zip`. It needs Xcode's Safari web extension converter.
- `open-browser-agent-0.1.0-sources.zip` is the source package for store review.

### Highlights

- **Side panel agents**: Browse and Ask presets, plus custom agents with their own instructions, tools, model and workspace. Sub-agents run in the background.
- **Page tools**: compact page snapshots, find, read, extract with a helper model, act (click, type, select, drag, real input where pages need it), in-place page edits, screenshots, downloads, tab management and tab groups.
- **Web search**: through the browser's default search engine, or through built-in keyless MCP search servers (Exa, Parallel, TinyFish, Firecrawl; off until you turn one on, since each sends queries to a third party). Answers cite their sources.
- **Skills**: built-in skills (fill forms, tidy tabs, help with OpenBrowserAgent, create skills). You can also customize skills, import and export skill packages, or let the agent pick a skill when a request fits.
- **MCP servers**: remote Streamable HTTP servers, with connection testing, per-tool switches, and a per-server option to send requests without the browser `Origin` header.
- **Sync** across devices through WebDAV or browser account sync:
  - per-item merge, so edits on two devices don't overwrite each other;
  - deletions sync safely, and a mass delete asks you first;
  - optional sync of chats and attachments.
  - See [docs/sync.md](https://github.com/Lumysia/OpenBrowserAgent/blob/main/docs/sync.md).
- **Smart bar** for selected text and editable fields: explain, translate, improve wording, read aloud. It is off by default; once on, it can be limited per site.
- **Local execution bridge** (optional): lets an agent run commands on your computer.
- **UI**: 9 interface languages, light and dark themes, and accent colours.

### Good to know

- You bring your own model provider and API key. Nothing is sent anywhere except the providers, MCP servers and sync servers you configure. See [Permissions and privacy](https://github.com/Lumysia/OpenBrowserAgent/blob/main/docs/permissions-and-privacy.md).
- Sync was tested with Koofr WebDAV and a local WebDAV server, on two devices. Other WebDAV services should work if they send strong ETags; the Sync page tells you if a server is not suitable.
- Export important chats before turning on sync for the first time.
- From this release on, updates keep your stored and synced data. Format changes will come with a migration.

Please report problems on the [issue tracker](https://github.com/Lumysia/OpenBrowserAgent/issues).
