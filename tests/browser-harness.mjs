import { setTimeout as delay } from "node:timers/promises";
import { STORAGE_KEYS } from "../src/shared/storage-keys.ts";
import { launchExtension, poll } from "./chromium.mjs";
import { providerFixture } from "./provider-fixtures.ts";

export const BROWSER_TEST_TIMEOUT =
  Number(process.env.OBA_TEST_TIMEOUT) || 240000;

export const QUIET_MS = 500;

export async function unchangedFor(getValue, quietMs = QUIET_MS) {
  const value = await getValue();
  const end = Date.now() + quietMs;
  while (Date.now() < end) {
    await delay(50);
    const now = await getValue();
    if (now !== value)
      throw new Error(`Changed while it had to stay: ${value} -> ${now}`);
  }
  return value;
}

export function fixtureProvider(baseUrl, extra = {}) {
  return {
    id: "fixture",
    type: "openai",
    baseUrl: `${baseUrl}/v1`,
    models: [{ id: "fixture", name: "fixture" }],
    ...extra,
  };
}

export function setPreferences(page, change) {
  return page.call(
    async ({ key, change }) => {
      const { [key]: preferences } = await chrome.storage.local.get(key);
      await chrome.storage.local.set({ [key]: { ...preferences, ...change } });
    },
    { key: STORAGE_KEYS.preferences, change },
  );
}

export const setupStepSaved = (page, step) =>
  page.call(
    async ({ key, step }) =>
      (await chrome.storage.session.get(key))[key]?.step === step,
    { key: STORAGE_KEYS.setupProgress, step },
  );

export async function startExtension({
  handle = (_request, response) => response.writeHead(404).end(),
  list,
  storage,
  launch = {},
  args = [],
} = {}) {
  const fixture = await providerFixture(handle, list);
  let browser;
  const close = async () => {
    try {
      await browser?.close();
    } finally {
      await fixture.close();
    }
  };
  try {
    browser = await launchExtension({
      ...launch,
      args: [...(launch.args || []), ...args],
    });
    const extensionUrl = (path) => `chrome-extension://${browser.id}/${path}`;
    const options = await browser.open(extensionUrl("options.html"));
    if (storage)
      await options.call(
        (items) => chrome.storage.local.set(items),
        storage(fixture.baseUrl),
      );
    return {
      browser,
      fixture,
      options,
      extensionUrl,
      close,
      url: (path, host = "127.0.0.1") =>
        fixture.baseUrl.replace("127.0.0.1", host) + path,
      setPreferences: (change) => setPreferences(options, change),
      worker: () =>
        browser.attach(
          (url) => url === extensionUrl("background.js"),
          "service_worker",
        ),
    };
  } catch (error) {
    await close();
    throw error;
  }
}

export function openToolRuns(page) {
  return page.call(() => {
    for (const trigger of document.querySelectorAll(
      '.tool-run > div > .ui-collapsible-trigger[aria-expanded="false"]',
    ))
      trigger.click();
  });
}

export function servePages(pages, request, response) {
  const page = pages[new URL(request.url, "http://host").pathname];
  if (page === undefined) return false;
  const { html, headers } = typeof page === "string" ? { html: page } : page;
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers?.range || "");
  if (Buffer.isBuffer(html) && range) {
    const start = Number(range[1]);
    const end = range[2] ? Number(range[2]) : html.length - 1;
    response
      .writeHead(206, {
        "Content-Type": "text/html",
        ...headers,
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes ${start}-${end}/${html.length}`,
      })
      .end(html.subarray(start, end + 1));
    return true;
  }
  response
    .writeHead(200, {
      "Content-Type": "text/html",
      ...(Buffer.isBuffer(html) && { "Accept-Ranges": "bytes" }),
      ...headers,
    })
    .end(html);
  return true;
}

export function contentScriptsRegistered(page, script) {
  return poll(() =>
    page.call(
      async (script) =>
        (await chrome.scripting.getRegisteredContentScripts()).some(
          (registered) => registered.js?.includes(script),
        ),
      script,
    ),
  );
}
