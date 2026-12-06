import assert from "node:assert/strict";
import { test } from "node:test";
import { chatContentKey } from "../src/shared/chat-keys.ts";
import { getMessages } from "../src/shared/i18n.ts";
import {
  BROWSER_TEST_TIMEOUT,
  fixtureProvider,
  startExtension,
} from "./browser-harness.mjs";
import { clickElement, elementCenter, hover } from "./cdp-input.mjs";
import { poll, settled } from "./chromium.mjs";

const t = getMessages("en-US");
const NOW = 1_767_225_600_000;
const chats = ["First chat", "Second chat"].map((title, index) => ({
  id: `chat-${index}`,
  title,
  createdAt: NOW - index,
  updatedAt: NOW - index,
  messageCount: 1,
}));
const content = (chat) => ({
  messages: [
    {
      id: `${chat.id}-user`,
      role: "user",
      content: chat.title,
      createdAt: chat.createdAt,
      parts: [{ id: `${chat.id}-text`, type: "text", text: chat.title }],
    },
  ],
});

function paint(page, title) {
  return page.call((title) => {
    const row = [...document.querySelectorAll(".history-item")].find((item) =>
      item.textContent.includes(title),
    );
    const style = (element) => {
      const computed = getComputedStyle(element);
      return {
        background: computed.backgroundColor,
        border: computed.borderTopColor,
        color: computed.color,
      };
    };
    return {
      row: style(row),
      select: style(row.querySelector(".history-select")),
      remove: style(row.querySelector(".history-delete-action")),
      destructive: (() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--destructive)";
        row.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      })(),
    };
  }, title);
}

const TRANSPARENT = "rgba(0, 0, 0, 0)";

test(
  "a hovered history row is one highlight across its actions, and its own action hovers apply",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startExtension({
      storage: (baseUrl) => ({
        language: "en-US",
        provider: { fixture: fixtureProvider(baseUrl) },
        preferences: { selectedModelId: "fixture:fixture" },
        chats,
        ...Object.fromEntries(
          chats.map((chat) => [chatContentKey(chat.id), content(chat)]),
        ),
      }),
    });
    try {
      const panel = await session.browser.open(
        session.extensionUrl("sidepanel.html"),
      );
      await clickElement(panel, `[aria-label="${t.sidepanel.chatHistory}"]`);
      await poll(() =>
        panel.call(
          () => document.querySelectorAll(".history-item").length === 2,
        ),
      );
      await settled(panel);
      const rest = await paint(panel, "Second chat");

      await hover(
        panel,
        await elementCenter(panel, ".history-select", { text: "Second chat" }),
      );
      await settled(panel);
      const hovered = await paint(panel, "Second chat");
      assert.notEqual(hovered.row.background, rest.row.background);
      assert.equal(hovered.select.background, TRANSPARENT);
      assert.equal(hovered.select.border, TRANSPARENT);

      const removeButton = await panel.call(() => {
        const row = [...document.querySelectorAll(".history-item")].find(
          (item) => item.textContent.includes("Second chat"),
        );
        const rect = row
          .querySelector(".history-delete-action")
          .getBoundingClientRect();
        return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      });
      await hover(panel, removeButton);
      await settled(panel);
      const onRemove = await paint(panel, "Second chat");
      assert.equal(onRemove.remove.color, onRemove.destructive);
      assert.notEqual(onRemove.row.background, rest.row.background);
    } finally {
      await session.close();
    }
  },
);
