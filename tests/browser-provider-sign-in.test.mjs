import assert from "node:assert/strict";
import { test } from "node:test";
import { getMessages } from "../src/shared/i18n.ts";
import { catalogProviders } from "../src/shared/provider-catalog.ts";
import {
  PROVIDER_SIGN_INS,
  SIGN_IN_IDS,
} from "../src/shared/provider-sign-in.ts";
import { ADD_PROVIDER_TYPES } from "../src/shared/providers.ts";
import { STORAGE_KEYS } from "../src/shared/storage-keys.ts";
import { OPTIONS_HASH } from "../src/shared/config.ts";
import { BROWSER_TEST_TIMEOUT, startExtension } from "./browser-harness.mjs";
import { clickElement, typeText } from "./cdp-input.mjs";
import { poll } from "./chromium.mjs";

const t = getMessages("en-US");
const p = t.providerSignIn;
const CHATGPT = PROVIDER_SIGN_INS.chatgpt;
const OPENROUTER = PROVIDER_SIGN_INS.openrouter;

const idToken = (claims) => {
  const part = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "none" })}.${part(claims)}.`;
};

const VENDOR_PATTERNS = [
  "https://auth.openai.com/*",
  "https://openrouter.ai/*",
].map((urlPattern) => ({ urlPattern }));

function vendorReply(url) {
  if (url.startsWith(CHATGPT.tokenUrl))
    return {
      type: "application/json",
      body: JSON.stringify({
        access_token: "stub-access",
        refresh_token: "stub-refresh",
        expires_in: 3600,
        scope: "openid profile email offline_access chatgpt.tokens.use.direct",
        id_token: idToken({ email: "person@example.test" }),
      }),
    };
  if (url.startsWith(OPENROUTER.tokenUrl))
    return {
      type: "application/json",
      body: JSON.stringify({ key: "sk-or-stub" }),
    };
  return { type: "text/html", body: "<title>Vendor sign-in</title>" };
}

async function serveVendors(...sessions) {
  const seen = [];
  for (const session of sessions) {
    session.on("Fetch.requestPaused", ({ requestId, request }) => {
      seen.push({ method: request.method, url: request.url });
      const reply = vendorReply(request.url);
      session
        .send("Fetch.fulfillRequest", {
          requestId,
          responseCode: 200,
          responseHeaders: [
            { name: "Content-Type", value: reply.type },
            { name: "Access-Control-Allow-Origin", value: "*" },
          ],
          body: Buffer.from(reply.body).toString("base64"),
        })
        .catch(() => undefined);
    });
    await session.send("Fetch.enable", { patterns: VENDOR_PATTERNS });
  }
  return seen;
}

const stored = (page, key) =>
  page.call(async (key) => (await chrome.storage.local.get(key))[key], key);

const syncStored = (page) =>
  page.call(async () => JSON.stringify(await chrome.storage.sync.get(null)));

const bodyText = (page) => page.call(() => document.body.textContent);

async function vendorTab(browser, prefix) {
  const target = await poll(async () =>
    (await browser.targets()).find(
      (item) => item.type === "page" && item.url.startsWith(prefix),
    ),
  );
  return {
    url: new URL(target.url),
    attach: () => browser.attach((url) => url === target.url),
  };
}

function redirectTab(tab, url) {
  tab.send("Page.navigate", { url }).catch(() => undefined);
}

async function addProvider(options, name) {
  await clickElement(options, "button", { text: t.sidepanel.addProvider });
  await poll(() =>
    options.call(() => !!document.querySelector("[cmdk-input]")),
  );
  await typeText(options, name, "[cmdk-input]");
  await clickElement(options, '[role="option"]', { text: name });
  await poll(() => options.call(() => !document.querySelector("[cmdk-input]")));
}

test(
  "the provider picker searches the catalog and a plan signs in up to the vendor's page",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startExtension();
    const { browser, options, extensionUrl } = session;
    try {
      await options.call(() => chrome.storage.local.set({ language: "en-US" }));
      await options.send("Page.navigate", {
        url: extensionUrl(`options.html${OPTIONS_HASH.providers}`),
      });
      await poll(() =>
        options.call(
          (label) =>
            [...document.querySelectorAll("button")].some((button) =>
              button.textContent.includes(label),
            ),
          t.sidepanel.addProvider,
        ),
      );
      const vendors = await serveVendors(browser.browser, options);

      await clickElement(options, "button", { text: t.sidepanel.addProvider });
      await poll(() =>
        options.call(() => !!document.querySelector("[cmdk-input]")),
      );
      const listed = await options.call(() => ({
        headings: [...document.querySelectorAll("[cmdk-group-heading]")].map(
          (heading) => heading.textContent,
        ),
        options: document.querySelectorAll('[role="option"]').length,
      }));
      assert.deepEqual(listed.headings, [
        p.groupSignIn,
        p.groupProviders,
        p.groupCustom,
      ]);
      assert.equal(
        listed.options,
        SIGN_IN_IDS.length +
          catalogProviders().length +
          ADD_PROVIDER_TYPES.length,
        "every plan, every catalog provider and every custom endpoint",
      );
      await typeText(options, "gro", "[cmdk-input]");
      const found = await poll(async () => {
        const names = await options.call(() =>
          [...document.querySelectorAll('[role="option"]')].map(
            (item) => item.textContent,
          ),
        );
        return names.length === 1 ? names : undefined;
      });
      assert.match(found[0], /Groq/);
      assert.match(found[0], /api\.groq\.com/);
      await options.send("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "Escape",
        code: "Escape",
        windowsVirtualKeyCode: 27,
      });

      await addProvider(options, "Groq");
      const providers = await poll(async () => {
        const all = await stored(options, STORAGE_KEYS.provider);
        return all?.groq ? all : undefined;
      });
      assert.deepEqual(
        {
          type: providers.groq.type,
          catalog: providers.groq.catalog,
          label: providers.groq.label,
          baseUrl: providers.groq.baseUrl,
        },
        {
          type: "openai",
          catalog: "groq",
          label: "Groq",
          baseUrl: "https://api.groq.com/openai/v1",
        },
      );
      assert.ok(!(await bodyText(options)).includes("Continue with"));

      await addProvider(options, "ChatGPT");
      await poll(async () =>
        (await bodyText(options)).includes("Continue with ChatGPT"),
      );
      await clickElement(options, "button", { text: "Continue with ChatGPT" });
      const chatgpt = await vendorTab(browser, CHATGPT.authorizeUrl);
      const asked = chatgpt.url.searchParams;
      assert.equal(asked.get("client_id"), "dynamic_agent_client");
      assert.equal(asked.get("agent_name_hint"), "OpenBrowserAgent");
      assert.match(asked.get("ext_agent_host_id"), /^urn:uuid:[0-9a-f-]{36}$/);
      assert.equal(asked.get("redirect_uri"), CHATGPT.redirectUri);
      assert.equal(asked.get("code_challenge_method"), "S256");
      assert.ok(
        asked.get("scope").split(" ").includes("chatgpt.tokens.use.direct"),
      );
      assert.ok((await bodyText(options)).includes(p.waiting));

      const tab = await chatgpt.attach();
      redirectTab(
        tab,
        `${CHATGPT.redirectUri}?code=stub-code&state=${asked.get("state")}&client_id=stub-client`,
      );
      await poll(async () =>
        (await bodyText(options)).includes(
          p.signedInAs.replace("{account}", "person@example.test"),
        ),
      );
      const credentials = await stored(
        options,
        STORAGE_KEYS.providerCredentials,
      );
      assert.equal(credentials.openai.access, "stub-access");
      assert.equal(credentials.openai.clientId, "stub-client");
      const signedIn = await poll(async () => {
        const saved = (await stored(options, STORAGE_KEYS.provider)).openai;
        return saved.signIn ? saved : undefined;
      });
      assert.equal(signedIn.signIn, "chatgpt");
      assert.equal(signedIn.apiKey || "", "");
      assert.ok(!JSON.stringify(signedIn).includes("stub-access"));
      assert.ok(!(await syncStored(options)).includes("stub-"));
      const exchange = vendors.find(
        (request) => request.url === CHATGPT.tokenUrl,
      );
      assert.equal(exchange?.method, "POST");

      await clickElement(options, "button", { text: p.signOut });
      await poll(async () =>
        (await bodyText(options)).includes("Continue with ChatGPT"),
      );
      assert.deepEqual(
        await stored(options, STORAGE_KEYS.providerCredentials),
        {},
      );
      assert.ok(vendors.some((request) => request.url === CHATGPT.revokeUrl));

      await clickElement(options, "button", { text: "Continue with ChatGPT" });
      await vendorTab(browser, CHATGPT.authorizeUrl);
      await clickElement(options, "button", { text: t.common.cancel });
      await poll(
        async () =>
          !(await browser.targets()).some((item) =>
            item.url.startsWith(CHATGPT.authorizeUrl),
          ),
      );
      assert.ok(!(await bodyText(options)).includes(p.waiting));
      assert.deepEqual(
        await stored(options, STORAGE_KEYS.providerCredentials),
        {},
      );

      await addProvider(options, "OpenRouter");
      await poll(async () =>
        (await bodyText(options)).includes("Continue with OpenRouter"),
      );
      await clickElement(options, "button", {
        text: "Continue with OpenRouter",
      });
      const router = await vendorTab(browser, OPENROUTER.authorizeUrl);
      assert.equal(
        router.url.searchParams.get("callback_url"),
        OPENROUTER.redirectUri,
      );
      assert.equal(
        router.url.searchParams.get("code_challenge_method"),
        "S256",
      );
      const routerTab = await router.attach();
      redirectTab(routerTab, `${OPENROUTER.redirectUri}?code=stub-code`);
      const cardField = (selector) =>
        options.call((selector) => {
          const card = [
            ...document.querySelectorAll(".ui-accordion-item"),
          ].find((item) =>
            item
              .querySelector(":scope > .ui-accordion-header")
              ?.textContent.includes("OpenRouter"),
          );
          return card?.querySelector(selector)?.value;
        }, selector);
      await poll(
        async () =>
          (await cardField('input[type="password"]')) === "sk-or-stub",
      );
      assert.equal(
        (await stored(options, STORAGE_KEYS.provider)).openrouter.apiKey || "",
        "",
        "the key waits for permission to send content before it is kept",
      );
      await options.call(() =>
        [...document.querySelectorAll(".ui-accordion-item")]
          .find((item) =>
            item
              .querySelector(":scope > .ui-accordion-header")
              ?.textContent.includes("OpenRouter"),
          )
          .querySelector(".ui-checkbox input")
          .click(),
      );
      const keyed = await poll(async () => {
        const all = await stored(options, STORAGE_KEYS.provider);
        return all?.openrouter?.apiKey === "sk-or-stub" ? all : undefined;
      });
      assert.equal(keyed.openrouter.signIn, undefined);
      assert.deepEqual(
        await stored(options, STORAGE_KEYS.providerCredentials),
        {},
      );
    } finally {
      await session.close();
    }
  },
);
