# Installation and Packaging

Download the zip for your browser from the [latest GitHub release](https://github.com/Lumysia/OpenBrowserAgent/releases/latest), or build it from source as described below. Chrome and other Chromium-based browsers are the supported target; the Firefox and Safari builds are experimental.

## Install a Release

- **Chrome / Chromium:** unzip `open-browser-agent-<version>-chrome.zip`, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and select the unzipped folder. To update, replace the folder's contents and click the reload button on the extension's card.
- **Firefox (experimental):** load `open-browser-agent-<version>-firefox.zip` as a temporary add-on from `about:debugging`. Firefox removes temporary add-ons when it restarts.
- **Safari (experimental):** convert `open-browser-agent-<version>-safari.zip` with Xcode's Safari web extension converter.

## Requirements

- Node.js 22.19.0 or later in the 22.x line, or Node.js 24 or newer, and npm. Prefer a supported LTS release.
- A Chromium-based browser for the default Chrome MV3 build.
- Optional: Firefox for the Firefox build target.
- Optional: Safari and Xcode for loading or packaging the Safari MV2 build.

## Install From Source

Install dependencies:

```bash
npm install
```

Create a production build:

```bash
npm run build
```

The unpacked extension is generated under `.output/chrome-mv3`. To load it:

1. Open `chrome://extensions` or `edge://extensions`.
2. Enable Developer mode.
3. Choose Load unpacked.
4. Select `.output/chrome-mv3`.

## Development

Run WXT development mode:

```bash
npm run dev
```

Firefox development mode:

```bash
npm run dev:firefox
```

Safari development mode:

```bash
npm run dev:safari
```

## Build

Create the production Chromium MV3 build:

```bash
npm run build
```

The unpacked extension is generated under:

```text
.output/chrome-mv3
```

Firefox build:

```bash
npm run build:firefox
```

The unpacked Firefox extension is generated under:

```text
.output/firefox-mv2
```

Safari build:

```bash
npm run build:safari
```

The unpacked Safari extension is generated under:

```text
.output/safari-mv2
```

Safari does not support Chrome's `sidePanel` manifest entry in this target. In Safari-compatible builds, clicking the extension action opens or focuses `sidepanel.html` as an extension tab instead.

Firefox uses its native sidebar. DOM scripting, tab navigation, downloads, default-engine search, and the separately installed Native Messaging bridge use Firefox extension APIs. Tools built on the Chrome debugger (trusted typing into rich editors, page JavaScript, developer diagnostics) are unavailable in Firefox and Safari. Safari has no default-engine search integration or local execution bridge in this project; its output still needs conversion and validation with Safari/Xcode on macOS.

For local execution bridge installation, lifecycle behavior, and browser-specific registration targets, see the [bridge guide](../packages/local-execution-bridge/README.md).

## Zip Package

Create a zip package with the project script:

```bash
npm run zip
```

The script runs WXT packaging and then renames the generated zip with the current short git commit hash.

For manual testing, unzip the package and load it as an unpacked extension. For store distribution, submit the generated zip artifact.

## Provider Setup

Open the extension settings and select AI providers.

The **Add AI provider** picker searches Pi's catalog by name, id or host and lists three groups: **Sign in with your plan**, **AI providers** (A to Z) and **Custom endpoint**.

- The catalog is the one that ships with the Pi agent runtime: every provider in it whose models use an API OpenBrowserAgent can stream and whose address needs no account-specific placeholder (OpenAI, Anthropic, Google, Mistral, OpenRouter, DeepSeek, Groq, xAI, Together, Z.ai, MiniMax and about two dozen more), with Pi's names, addresses, context windows and thinking settings. Providers that need an account-specific address (Amazon Bedrock, Azure, Cloudflare, Google Vertex) or a sign-in OpenBrowserAgent does not offer (GitHub Copilot) are left out.
- **Custom endpoint** adds any server that speaks one of four APIs: OpenAI-compatible, OpenAI Responses-compatible, Anthropic-compatible or Ollama-compatible.
- **Sign in with your plan** offers ChatGPT (OpenAI) and OpenRouter: the extension opens the provider's sign-in page, and no API key is pasted. A ChatGPT sign-in syncs with the keys group like an API key, so another device that has the sync passphrase is signed in too; the provider's page shows whether this device is signed in, and what to do when it is not.

Each provider can define display name, API key where applicable, base URL where applicable, fetched models, custom models, default chat model, and image model settings.
