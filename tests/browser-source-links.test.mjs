import assert from "node:assert/strict";
import { test } from "node:test";
import { getMessages } from "../src/shared/i18n.ts";
import {
  BROWSER_TEST_TIMEOUT,
  fixtureProvider,
  startExtension,
} from "./browser-harness.mjs";
import { clickElement } from "./cdp-input.mjs";
import { poll } from "./chromium.mjs";

const t = getMessages("en-US");
const NOW = 1_767_225_600_000;
const OPENED = "https://alpha.example/guide";
const FOUND = "https://beta.example/results";
const UNSEEN = "https://gamma.example/";

const ANSWER = `The guide says so, see [Alpha guide](${OPENED}#part), and a search listed [Beta results](${FOUND}). One more claim is at [Gamma](${UNSEEN}). A titled one: [Titled](https://delta.example/x "Author title"). A hostile one: [Hostile](https://evil.example/a"onmouseover="alert(1)). Older notes still use a chip [[cite:source_1]].`;

const chat = {
  id: "chat-links",
  title: "Links",
  agentId: "browse-agent",
  createdAt: NOW,
  updatedAt: NOW,
};

const messages = [
  {
    id: "u1",
    role: "user",
    content: "Where is it?",
    createdAt: NOW,
    parts: [{ id: "u1p", type: "text", text: "Where is it?" }],
  },
  {
    id: "a1",
    role: "assistant",
    content: ANSWER,
    createdAt: NOW + 1,
    metadata: { runMetrics: { startedAt: NOW, endedAt: NOW + 2 } },
    parts: [{ id: "a1p", type: "text", text: ANSWER, state: "done" }],
  },
];

const sources = [
  {
    id: "source_1",
    kind: "page",
    title: "Alpha guide",
    url: OPENED,
    createdAt: NOW,
  },
  {
    id: "source_2",
    kind: "search",
    title: "Beta results",
    url: FOUND,
    createdAt: NOW,
  },
];

test(
  "links in an answer: visited pages get an icon, unseen ones a marker, and one row lists the sources",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startExtension({
      storage: (baseUrl) => ({
        language: "en-US",
        provider: { fixture: fixtureProvider(baseUrl) },
        preferences: {
          selectedModelId: "fixture:fixture",
          selectedAgentId: "browse-agent",
        },
        chats: [{ ...chat, messageCount: messages.length }],
        [`chats/${chat.id}`]: { messages, sources },
      }),
    });
    try {
      const panel = await session.browser.open(
        session.extensionUrl("sidepanel.html"),
      );
      await clickElement(panel, `[aria-label="${t.sidepanel.chatHistory}"]`);
      await clickElement(panel, ".history-select");
      await poll(() =>
        panel.call(() => !!document.querySelector(".markdown a")),
      );
      const links = await panel.call(() =>
        [...document.querySelectorAll(".markdown a")].map((link) => ({
          text: link.textContent,
          className: link.className,
          kind: link.dataset.sourceKind,
          title: link.title,
          style: link.getAttribute("style") || "",
          attributes: [...link.attributes].map((attribute) => attribute.name),
        })),
      );
      const by = (text) => links.find((link) => link.text === text);
      assert.match(by("Alpha guide").className, /source-link/);
      assert.equal(by("Alpha guide").kind, "page");
      assert.match(by("Alpha guide").style, /--favicon:url\(/);
      assert.equal(by("Beta results").kind, "search");
      assert.match(by("Gamma").className, /link-unopened/);
      assert.equal(by("Gamma").title, t.sidepanel.linkNotOpened);
      assert.equal(by("Titled").title, "Author title");
      assert.match(by("Titled").className, /link-unopened/);
      assert.ok(
        links.every(
          (link) => !link.attributes.some((name) => name.startsWith("on")),
        ),
      );
      assert.equal(
        await panel.call(
          () => document.querySelectorAll(".citation-chip").length,
        ),
        1,
      );

      const row = ".sources-row .ui-disclosure-trigger";
      assert.match(
        await panel.call(
          (selector) => document.querySelector(selector).textContent,
          row,
        ),
        /Sources · 2/,
      );
      assert.equal(
        await panel.call(
          () => document.querySelectorAll(".sources-row-item").length,
        ),
        0,
      );
      await clickElement(panel, row);
      await poll(() =>
        panel.call(
          () => document.querySelectorAll(".sources-row-item").length === 2,
        ),
      );
      assert.deepEqual(
        await panel.call(() =>
          [...document.querySelectorAll(".sources-row-item")].map((item) =>
            item.textContent.trim(),
          ),
        ),
        ["Alpha guide", `Beta results${t.sidepanel.sourceSearchResult}`],
      );
    } finally {
      await session.close();
    }
  },
);
