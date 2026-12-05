import assert from "node:assert/strict";
import { test } from "node:test";
import { getMessages } from "../src/shared/i18n.ts";
import { sendComposer, typeComposer } from "./browser-composer.mjs";
import { clickElement } from "./cdp-input.mjs";
import { poll } from "./chromium.mjs";
import {
  BROWSER_TEST_TIMEOUT,
  fixtureProvider,
  startExtension,
} from "./browser-harness.mjs";
import { reply } from "./provider-fixtures.ts";

const t = getMessages("en-US");
const CAREFUL = {
  id: "careful",
  name: "Careful",
  description: "",
  prompt: "",
  toolGroups: ["pages", "browser", "web"],
  askGroups: ["localExecution"],
  workspace: false,
  createdAt: 1,
  updatedAt: 1,
};

const lastToolResult = (body) =>
  body.messages.findLast((item) => item.role === "tool")?.content;

test(
  "an Ask capability asks before the call, and a refusal reaches the model",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startExtension({
      handle: (request, response) => {
        if (!request.url.startsWith("/v1/"))
          return response.writeHead(404).end();
        const answered = request.body.messages.some(
          (item) => item.role === "tool",
        );
        reply(
          response,
          "openai",
          answered
            ? { text: "Understood." }
            : {
                calls: [
                  {
                    id: "run_1",
                    name: "localCommand",
                    args: { action: "run", command: "echo hello" },
                  },
                ],
              },
        );
      },
      storage: (baseUrl) => ({
        provider: { fixture: fixtureProvider(baseUrl) },
        language: "en-US",
        agents: [CAREFUL],
        preferences: {
          selectedModelId: "fixture",
          selectedAgentId: "careful",
          autoRetry: false,
        },
      }),
    });
    const { browser, extensionUrl, fixture } = session;
    try {
      const panel = await browser.open(extensionUrl("sidepanel.html"));
      await poll(() =>
        panel.call(() => !!document.querySelector(".composer-box textarea")),
      );
      await typeComposer(panel, "Run a command");
      await sendComposer(panel);
      await poll(() =>
        panel.call(
          (label) =>
            [...document.querySelectorAll(".tool-question-option")].some(
              (item) => item.textContent.includes(label),
            ),
          t.sidepanel.approvalAllow,
        ),
      );
      const asked = await panel.call(() => ({
        title: document.querySelector(".tool-question-title")?.textContent,
        options: [...document.querySelectorAll(".tool-question-option")].map(
          (item) => item.textContent,
        ),
      }));
      assert.equal(asked.title, "Allow localCommand?");
      assert.match(asked.options.join("|"), /echo hello/);
      assert.equal(
        fixture.requests.filter((item) =>
          item.body?.messages?.some((message) => message.role === "tool"),
        ).length,
        0,
      );
      await clickElement(panel, ".tool-question-option", {
        text: t.sidepanel.approvalDeny,
      });
      await clickElement(panel, ".tool-question-stack button[type=submit]");
      await poll(() =>
        panel.call(() => document.body.innerText.includes("Understood.")),
      );
      const result = lastToolResult(fixture.requests.at(-1).body);
      assert.match(JSON.stringify(result), /did not allow this call/);
    } finally {
      await session.close();
    }
  },
);

test(
  "the agent button shows only when there is more than one agent",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startExtension({
      storage: (baseUrl) => ({
        provider: { fixture: fixtureProvider(baseUrl) },
        language: "en-US",
        preferences: { selectedModelId: "fixture" },
      }),
    });
    try {
      const panel = await session.browser.open(
        session.extensionUrl("sidepanel.html"),
      );
      const buttons = () =>
        panel.call(
          () => document.querySelectorAll(".composer-agent-trigger").length,
        );
      await poll(() =>
        panel.call(() => !!document.querySelector(".composer-model-trigger")),
      );
      assert.equal(await buttons(), 0);
      await session.options.call((agent) => {
        return chrome.storage.local
          .get("agents")
          .then(({ agents = [] }) =>
            chrome.storage.local.set({ agents: [...agents, agent] }),
          );
      }, CAREFUL);
      await poll(async () => (await buttons()) === 1);
      await session.options.call(() =>
        chrome.storage.local.get("agents").then(({ agents }) =>
          chrome.storage.local.set({
            agents: agents.filter((item) => item.id !== "careful"),
          }),
        ),
      );
      await poll(async () => (await buttons()) === 0);
    } finally {
      await session.close();
    }
  },
);
