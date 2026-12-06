import assert from "node:assert/strict";
import { test } from "node:test";
import { getMessages } from "../src/shared/i18n.ts";
import { PROVIDER_SIGN_INS } from "../src/shared/provider-sign-in.ts";
import { STORAGE_KEYS } from "../src/shared/storage-keys.ts";
import { formatMessage } from "../src/shared/text.ts";
import { sendComposer, typeComposer } from "./browser-composer.mjs";
import {
  BROWSER_TEST_TIMEOUT,
  fixtureProvider,
  setPreferences,
  startExtension,
} from "./browser-harness.mjs";
import { clickElement } from "./cdp-input.mjs";
import { poll } from "./chromium.mjs";

const t = getMessages("en-US");
const labels = t.replyFailure;
const CHATGPT = PROVIDER_SIGN_INS.chatgpt;
const DAY = 24 * 60 * 60 * 1000;

function latestUserText(request) {
  const user = request.body.messages.filter((item) => item.role === "user");
  return JSON.stringify(user.at(-1)?.content);
}

test(
  "a failed reply says what failed and offers the action that fixes it, never Continue",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startExtension({
      handle: (request, response) => {
        if (!request.url.startsWith("/v1/"))
          return response.writeHead(404).end();
        const prompt = latestUserText(request);
        if (prompt.includes("CREDIT"))
          return response
            .writeHead(429, {
              "content-type": "application/json",
              "x-should-retry": "false",
            })
            .end(
              JSON.stringify({
                error: {
                  message: "You exceeded your current quota.",
                  type: "insufficient_quota",
                  code: "insufficient_quota",
                },
              }),
            );
        if (prompt.includes("PLAN"))
          return response
            .writeHead(429, {
              "content-type": "application/json",
              "x-should-retry": "false",
            })
            .end(
              JSON.stringify({
                error: {
                  type: "usage_limit_reached",
                  plan_type: "plus",
                  resets_at: Math.floor(Date.now() / 1000) + 3 * 3600,
                },
              }),
            );
        if (prompt.includes("LIMIT"))
          return response
            .writeHead(429, {
              "content-type": "application/json",
              "retry-after": "1",
            })
            .end(JSON.stringify({ error: { message: "slow down" } }));
        return response
          .writeHead(401, { "content-type": "application/json" })
          .end(JSON.stringify({ error: { message: "bad credentials" } }));
      },
      storage: (baseUrl) => ({
        provider: {
          keyed: fixtureProvider(baseUrl, {
            id: "keyed",
            label: "Keyed AI",
            apiKey: "sk-test",
            models: [{ id: "keyed", name: "keyed" }],
          }),
          plan: fixtureProvider(baseUrl, {
            id: "plan",
            label: "ChatGPT",
            signIn: "chatgpt",
            models: [{ id: "plan", name: "plan" }],
          }),
          planned: fixtureProvider(baseUrl, {
            id: "planned",
            label: "ChatGPT",
            signIn: "chatgpt",
            models: [{ id: "planned", name: "planned" }],
          }),
          bare: fixtureProvider(baseUrl, {
            id: "bare",
            label: "ChatGPT",
            signIn: "chatgpt",
            models: [{ id: "bare", name: "bare" }],
          }),
          down: fixtureProvider("http://127.0.0.1:1", {
            id: "down",
            label: "Down AI",
            apiKey: "sk-test",
            models: [{ id: "down", name: "down" }],
          }),
        },
        [STORAGE_KEYS.providerCredentials]: {
          plan: {
            signIn: "chatgpt",
            access: "access",
            refresh: "refresh",
            expires: Date.now() + DAY,
            clientId: "client",
          },
          planned: {
            signIn: "chatgpt",
            access: "access-planned",
            refresh: "refresh-planned",
            expires: Date.now() + DAY,
            clientId: "client",
          },
        },
        language: "en-US",
        preferences: { selectedModelId: "keyed", autoRetry: false },
      }),
    });
    const { browser, extensionUrl, options } = session;
    try {
      const worker = await session.worker();
      worker.on("Fetch.requestPaused", ({ requestId }) => {
        worker
          .send("Fetch.fulfillRequest", {
            requestId,
            responseCode: 400,
            responseHeaders: [
              { name: "Content-Type", value: "application/json" },
              { name: "Access-Control-Allow-Origin", value: "*" },
            ],
            body: Buffer.from('{"error":"invalid_grant"}').toString("base64"),
          })
          .catch(() => undefined);
      });
      await worker.send("Fetch.enable", {
        patterns: [{ urlPattern: `${CHATGPT.tokenUrl}*` }],
      });
      const panel = await browser.open(extensionUrl("sidepanel.html"));
      await poll(() =>
        panel.call(() => !!document.querySelector(".composer-box textarea")),
      );
      const notices = () =>
        panel.call(() =>
          [...document.querySelectorAll(".run-stop-notice")].map((item) => ({
            text: item.querySelector(".run-stop-notice-text")?.textContent,
            buttons: [...item.querySelectorAll("button")].map(
              (button) => button.textContent,
            ),
          })),
        );
      const send = async (text, model) => {
        await setPreferences(options, { selectedModelId: model });
        await typeComposer(panel, text);
        await sendComposer(panel);
      };
      const waitForNotices = (count, ready = () => true) =>
        poll(async () => {
          const value = await notices();
          return value.length === count && ready(value.at(-1)) && value;
        }, 60000);
      const failed = (notice) => notice.buttons.length > 0;

      await send("KEY please", "keyed");
      let seen = await waitForNotices(1, failed);
      assert.equal(
        seen[0].text,
        formatMessage(labels.keyRejected, { name: "Keyed AI" }),
      );
      assert.deepEqual(seen[0].buttons, [labels.openKey]);

      await send("SIGNIN please", "plan");
      seen = await waitForNotices(2, failed);
      assert.equal(
        seen[1].text,
        formatMessage(labels.signIn, { name: CHATGPT.label }),
      );
      assert.deepEqual(seen[1].buttons, [labels.signInAgain]);
      assert.deepEqual(
        await panel.call(
          async (key) => (await chrome.storage.local.get(key))[key],
          STORAGE_KEYS.rejectedSignIns,
        ),
        { plan: "refresh" },
      );
      await clickElement(panel, ".run-stop-notice button", {
        text: labels.signInAgain,
      });
      await poll(async () =>
        (await browser.targets()).some((target) =>
          target.url.startsWith(CHATGPT.authorizeUrl),
        ),
      );

      await send("BARE please", "bare");
      seen = await waitForNotices(3, failed);
      assert.equal(
        seen[2].text,
        formatMessage(labels.signInMissing, { name: CHATGPT.label }),
      );
      assert.deepEqual(seen[2].buttons, [labels.signInAgain]);

      await send("DOWN please", "down");
      seen = await waitForNotices(4, failed);
      assert.equal(
        seen[3].text,
        formatMessage(labels.offline, { name: "Down AI" }),
      );
      assert.deepEqual(seen[3].buttons, [labels.retry]);

      await send("CREDIT please", "keyed");
      seen = await waitForNotices(5);
      assert.equal(
        seen[4].text,
        formatMessage(labels.quotaCredit, { name: "Keyed AI" }),
      );
      assert.deepEqual(seen[4].buttons, []);

      await send("PLAN please", "planned");
      seen = await waitForNotices(6, (notice) => notice.buttons.length > 0);
      assert.match(
        seen[5].text,
        /^You’ve reached your ChatGPT usage limit\. Next reset: /,
      );
      assert.doesNotMatch(seen[5].text, /few minutes/);
      assert.deepEqual(seen[5].buttons, [t.providerSignIn.manageUsage]);
      await clickElement(panel, ".run-stop-notice button", {
        text: t.providerSignIn.manageUsage,
      });
      await poll(async () =>
        (await browser.targets()).some((target) =>
          target.url.startsWith(CHATGPT.usageUrl),
        ),
      );

      await send("LIMIT please", "keyed");
      seen = await waitForNotices(7, failed);
      assert.match(
        seen[6].text,
        /^Keyed AI is limiting requests right now\. Try again after /,
      );
      assert.deepEqual(seen[6].buttons, [labels.retry]);
      const limited = () =>
        session.fixture.requests.filter((request) =>
          latestUserText(request).includes("LIMIT"),
        ).length;
      const before = limited();
      await clickElement(panel, ".run-stop-notice button", {
        text: labels.retry,
      });
      await poll(() => limited() > before);
    } finally {
      await session.close();
    }
  },
);
