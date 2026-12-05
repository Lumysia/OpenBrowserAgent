import { defineConfig } from "wxt";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkSandboxWorker,
  quickjsWasmUrl,
} from "./scripts/quickjs-wasm-plugin";
import { MANIFEST_COMMANDS } from "./src/shared/commands";
import {
  CODE_SANDBOX_CSP,
  CODE_SANDBOX_PATH,
} from "./src/shared/code-sandbox/paths";

const permissions = [
  "scripting",
  "tabs",
  "storage",
  "downloads",
  "unlimitedStorage",
  "alarms",
  "declarativeNetRequestWithHostAccess",
  "contextMenus",
  "webNavigation",
] as const;
const chromiumAndFirefoxPermissions = [
  "nativeMessaging",
  "search",
  "notifications",
] as const;
const sourcemap = process.env.WXT_SOURCEMAP === "true";
const require = createRequire(import.meta.url);
const extensionPagesCsp =
  "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'; img-src 'self' data: blob: http: https:;";

function hasSandboxPages(browser: string) {
  return browser !== "safari";
}

function sandboxManifest(browser: string, manifestVersion: 2 | 3) {
  if (!hasSandboxPages(browser)) return {};
  const pages = [CODE_SANDBOX_PATH.page];
  return manifestVersion === 3
    ? {
        sandbox: { pages },
        content_security_policy: {
          extension_pages: extensionPagesCsp,
          sandbox: CODE_SANDBOX_CSP,
        },
      }
    : { sandbox: { pages, content_security_policy: CODE_SANDBOX_CSP } };
}

const chromiumOnlyPermissions = [
  "tabGroups",
  "sidePanel",
  "debugger",
  "offscreen",
  "favicon",
] as const;

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  hooks: {
    "build:publicAssets": (wxt, files) => {
      files.push({
        absoluteSrc:
          require.resolve("@jitl/quickjs-ng-wasmfile-release-sync/wasm"),
        relativeDest: CODE_SANDBOX_PATH.wasm,
      });
      if (!hasSandboxPages(wxt.config.browser)) {
        const page = files.findIndex(
          (file) => file.relativeDest === CODE_SANDBOX_PATH.page,
        );
        if (page >= 0) files.splice(page, 1);
      }
    },
    "build:done": (wxt) =>
      checkSandboxWorker(join(wxt.config.outDir, CODE_SANDBOX_PATH.worker)),
  },
  vite: () => ({
    plugins: [quickjsWasmUrl()],
    build: {
      sourcemap,
    },
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
  }),
  manifest: ({ browser, manifestVersion }) => ({
    name: "__MSG_extName__",
    description: "__MSG_extDescription__",
    default_locale: "en",
    permissions:
      browser === "safari"
        ? [...permissions]
        : browser === "firefox"
          ? [...permissions, ...chromiumAndFirefoxPermissions]
          : [
              ...permissions,
              ...chromiumAndFirefoxPermissions,
              ...chromiumOnlyPermissions,
            ],
    host_permissions: ["<all_urls>"],
    content_security_policy: {
      extension_pages: extensionPagesCsp,
    },
    ...sandboxManifest(browser, manifestVersion),
    icons: {
      16: "icons/16.png",
      32: "icons/32.png",
      48: "icons/48.png",
      128: "icons/128.png",
    },
    action: {
      default_title: "OpenBrowserAgent",
    },
    commands: MANIFEST_COMMANDS,
    options_ui: {
      open_in_tab: true,
      page: "options.html",
    },
    ...(browser === "safari"
      ? {}
      : {
          side_panel: {
            default_path: "sidepanel.html",
          },
        }),
    ...(browser === "firefox"
      ? {
          browser_specific_settings: {
            gecko: {
              id: "open-browser-agent@openbrowseragent.local",
              data_collection_permissions: {
                required: [
                  "browsingActivity",
                  "searchTerms",
                  "websiteContent",
                  "websiteActivity",
                ],
              },
            },
          },
        }
      : {}),
  }),
});
