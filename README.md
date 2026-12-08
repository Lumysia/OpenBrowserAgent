<p align="center"><img src="docs/assets/brand/icon.svg" alt="" width="96" height="96"></p>

# OpenBrowserAgent

OpenBrowserAgent puts an AI agent in your browser's side panel. Ask about the page you're on, research a question across tabs, or hand over a task: the agent reads pages, clicks, types and moves between tabs while you watch every step. It also translates web pages and video subtitles, and adds quick actions to text you select.

You bring your own model: a cloud provider with your own API key, a ChatGPT or OpenRouter plan you already pay for, or a model running on your own computer. OpenBrowserAgent has no account and no server of its own.

<p align="center">
  <img src="store/screenshots/en-US/screenshot-1-ask.png" alt="The side panel answering a question about the open article, with its source" width="900">
</p>

## What it does

### Chat with pages in the side panel

- Ask about the current page, several tabs, selected text, a page element or files you attach. Answers stream in and link back to their sources.
- Replies render Markdown, code with syntax highlighting, math and Mermaid diagrams (with SVG and PNG download).
- Keep your chat history: rename, delete, export or import chats, and queue more messages while a reply is still running.

### Let the agent work in the browser

- The built-in **Browse** agent reads pages, opens and switches tabs, clicks, types, fills in forms, picks options, scrolls and edits pages in place. Agents you make can be limited to what you choose, for example reading pages only.
- It notices what changed after each step, takes screenshots (also of one element, enlarged), searches inside long pages and files, reads PDF and Office documents, runs web searches, and downloads or saves files for you.
- For exact numbers it can write JavaScript and run it in a sandbox on your device that has no network access.
- In Chrome it can record a tab's failed requests and console errors while you reproduce a problem, with credentials removed before the model sees them.
- It works on its own tab, so you can keep browsing while it runs, and it asks you when it is unsure.
- Create your own agents with their own instructions, tools, model and an optional workspace with memory. Agents can hand work to sub-agents that run in the background. Agents can be imported and exported.

### Run tasks on a schedule and watch pages

- Have the agent do something later or on a schedule: once, every few minutes, hours or days, several times a day, weekly, or monthly on chosen days, with an optional end date or number of runs. Or start a task when something happens in the browser: a page matching an address you give finishes loading, the browser starts, or a download finishes. Or watch a page (all of it or one part you pick) and get told when it changes the way you describe, such as a price dropping below a number.
- A watch reads the page without the AI model and calls the model only when the content changed, so checking often costs little. Each run is told what the last few runs found, so a task such as "tell me what's new on this blog" reports only what is new.
- Results arrive as system notifications and as ordinary chats in the side panel's task list, where you create, edit, pause, run or delete tasks. You can also ask the agent to set one up, change it or remove it in words.
- Tasks use the agent's tools like a chat does, so they can click, type and submit; turn on Only look in this task to keep one to reading and reporting. Tasks you ask the agent for in a chat run as asked; tasks that arrive by sync wait for your OK on each device.
- Tasks run while the browser is open, each on the device it belongs to. When your AI provider turns a run away (quota used up, signed out, rate-limited, unreachable), tasks skip the run and wait instead of pausing, the task list says why with a button to sign in again or check usage, and one notification covers the whole outage.

### Translate pages and video subtitles

- Translate a whole page from the toolbar menu, the translate button on the page edge, the right-click menu or a keyboard shortcut (Alt+A, Control+Shift+A on macOS). The translation sits under each paragraph or replaces it, keeping the page's layout and font; code and form fields are left alone.
- Choose the engine: the browser's on-device translator (the default, where the browser has one), your AI model, or Google's or Microsoft's free translation.
- Translate a video's subtitles on any site, with each line shown with its translation under it, also in fullscreen. Start it for one video from its right-click menu, or turn it on for every video in Settings (off by default). Style the subtitles with a live preview.
- One "Translate into" language is used for pages, subtitles and the smart bar.

### Act on selected text with the smart bar

- Select text to translate, search, copy or ask about it, or run a pinned skill on it: Explain, and in a text field Improve writing and Fix spelling & grammar, are pinned by default, and any skill of yours can be pinned too. Translating a single word shows a dictionary entry with the meaning it has on that page, and results can be read aloud.
- The smart bar is off until you turn it on (in setup or Settings). Show it on selection or only with a shortcut, and choose the sites it appears on.

### Start from the page

- The toolbar button opens a small menu for the current site: translate the page, turn the smart bar on for the site, translate the video's subtitles, choose the "Translate into" language, or open the side panel. Ctrl+Shift+Y (Command+Shift+Y on macOS) opens the side panel directly.
- The right-click menu can ask about the page, translate the page, a selection or a video's subtitles, search the web, copy the page as Markdown and run pinned skills on the page, the selected text or a link (Summarize is pinned by default). Each item can be turned off, and the skills you pin there are yours to choose. A new chat can show pinned skills as buttons.
- A guided setup on install covers an AI provider, what to add to web pages and keyboard shortcuts, or connects sync if you already use OpenBrowserAgent on another device.

### Extend it with skills, MCP and local tools

- Record a skill by doing a browser task once: choose "+" → Record a skill, do the task, press Stop, and the agent writes the skill, you review it and save it (or save and try it once straight away). What you type is never recorded.
- Skills are reusable instructions for one kind of task. Pick one with `/` or "+" in the message box, or let the agent use it when a request fits. Built-in skills update with the extension; write your own, ask the agent to "save what we just did as a skill", or import and export skill packages. See [Skills](docs/skills.md).
- Connect remote MCP servers (Streamable HTTP) for more tools such as web search. Recommended servers are added in one click; any server can be added by URL or imported from JSON. A server must pass a connection test before it can be turned on, and each of its tools can be turned off.
- The optional [local execution bridge](packages/local-execution-bridge/README.md) lets an agent run shell commands on your computer. It is a separate program: nothing runs on your computer until you install it and add it in Settings, and each agent's tool settings decide whether it may use it.
- With the same bridge, coding agents on your computer such as Claude Code, Codex and OpenCode can use your browser's tools. Connect each one in Settings → Advanced → Local agents, choose whether it may act or only read, and stop it from its chat in the side panel. See [Local agents](docs/product-overview.md#local-agents).

### Use your own models

- Pick a provider from the catalog that ships with the extension, with its address, models and reasoning levels filled in, or add any server that speaks the OpenAI (Chat Completions or Responses), Anthropic or Ollama API at a base URL. The models come from the provider's own server, and you can add others by name.
- Instead of an API key you can sign in with a ChatGPT plan or continue with OpenRouter. A ChatGPT sign-in follows you to your other devices when you sync keys.
- One Models table chooses the model for chat, the fast model (smart bar, reading long pages, summarizing long chats), page translation and image generation.
- An AI provider on another server receives nothing until you agree to send your content to it. Models on your own computer or local network need no permission.

### Sync across devices

- Sync through your browser account or your own WebDAV storage. Sync is off until you choose a backend.
- Settings, agents and skills always sync. API keys (encrypted with your own passphrase) and chats are off by default; files sync over WebDAV.
- A sync code connects another device in one paste, and changes merge item by item, so edits on two devices don't overwrite each other. See [Sync](docs/sync.md).

### Look and language

- Light, dark or system theme with accent colours.
- The interface is available in English, German, Spanish, French, Japanese, Korean, Brazilian Portuguese, Simplified Chinese and Traditional Chinese.

## Screenshots

<table>
  <tr>
    <td width="50%"><strong>Filling in a form</strong><br><img src="store/screenshots/en-US/screenshot-2-agent.png" alt="The agent filling in a booking form and stopping before it submits" width="100%"></td>
    <td width="50%"><strong>Page translation</strong><br><img src="store/screenshots/en-US/screenshot-3-translate.png" alt="A Japanese article with the English translation under each paragraph" width="100%"></td>
  </tr>
  <tr>
    <td width="50%"><strong>Agents</strong><br><img src="store/screenshots/en-US/screenshot-4-agents.png" alt="Agent settings with the Browse agent and its capabilities" width="100%"></td>
    <td width="50%"><strong>AI providers and models</strong><br><img src="store/screenshots/en-US/screenshot-5-providers.png" alt="AI provider settings with a provider's connection and models" width="100%"></td>
  </tr>
</table>

## Install

Chrome and other Chromium-based browsers (Edge, Brave, Arc) are the supported target. The Firefox and Safari builds are experimental: they build and pass the shared tests but have not been tested on real browsers yet, and tools that need Chrome's debugger (such as typing into some rich editors, page JavaScript and developer diagnostics) are not available there.

On Chrome, install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/openbrowseragent/agklnmanaindpkdlmjnkodiainbkmabn). Or download the zip for your browser from the [latest release](https://github.com/Lumysia/OpenBrowserAgent/releases/latest):

- **Chrome / Chromium:** unzip `open-browser-agent-<version>-chrome.zip`, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and select the unzipped folder. To update, replace the folder's contents and click the reload button on the extension's card.
- **Firefox (experimental):** load `open-browser-agent-<version>-firefox.zip` as a temporary add-on from `about:debugging`.
- **Safari (experimental):** convert `open-browser-agent-<version>-safari.zip` with Xcode's Safari web extension converter.

To build from source instead, see [Development](#development).

## Privacy

- Nothing is sent anywhere except the AI providers, MCP servers, translation engine and sync storage you choose.
- Page translation with the browser's built-in translator stays on your device. Google's and Microsoft's free translation receive the page text.
- Every tool the agent runs is shown as it runs, with its details.

Details: [Permissions and privacy](docs/permissions-and-privacy.md) and the [privacy policy](PRIVACY.md).

## Documentation

- [Product overview](docs/product-overview.md)
- [Skills](docs/skills.md)
- [Sync](docs/sync.md)
- [Permissions and privacy](docs/permissions-and-privacy.md)
- [Installation and packaging](docs/installation-and-packaging.md)
- [Local execution bridge](packages/local-execution-bridge/README.md)
- [Changelog](CHANGELOG.md)

## Development

Use Node.js 22.19.0 or later in the 22.x line, or Node.js 24 or newer. Prefer a supported LTS release.

```bash
npm install
npm run dev
```

Browser-specific development targets:

```bash
npm run dev:firefox
npm run dev:safari
```

Run the type check and tests:

```bash
npm run compile
npm test
```

## Build

`npm run build` builds every target. Each one can also be built on its own:

```bash
npm run build
npm run build:chrome
npm run build:firefox
npm run build:safari
```

Build outputs are written to `.output/chrome-mv3`, `.output/firefox-mv2` and `.output/safari-mv2`.

## License

OpenBrowserAgent is licensed under the [GNU Affero General Public License v3.0](LICENSE).
