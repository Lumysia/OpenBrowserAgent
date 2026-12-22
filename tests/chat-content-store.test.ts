import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { createChatContentStore } from "../entrypoints/sidepanel/chat-content-store";
import type { ChatContent } from "../src/shared/types";
import { installChrome } from "./fake-chrome";

const held: Array<() => void> = [];

beforeEach(() => {
  held.length = 0;
  installChrome();
  const area = chrome.storage.local;
  const get = area.get.bind(area) as (key: string) => Promise<unknown>;
  area.get = ((key: string) =>
    new Promise<unknown>((resolve) =>
      held.push(() => resolve(get(key))),
    )) as typeof area.get;
});

const content = (...texts: string[]) =>
  ({
    messages: texts.map((text) => ({
      id: text,
      role: "user",
      parts: [{ type: "text", text }],
    })),
  }) as ChatContent;

const texts = (value: ChatContent | undefined) =>
  value?.messages.map((message) => message.id);

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

async function finishOneWrite() {
  held.shift()?.();
  await settle();
}

async function leftWithPendingWrite() {
  const store = createChatContentStore(() => undefined);
  void store.set("a", content("first"));
  store.retain(new Set(["b"]));
  await settle();
  return store;
}

test("a chat reopened while it is being written keeps what was sent since", async () => {
  const store = await leftWithPendingWrite();
  const stop = store.subscribe("a", () => undefined);
  store.retain(new Set(["a"]));
  const sent = store.set("a", content("first", "second"), "immediate");
  await finishOneWrite();
  assert.deepEqual(texts(store.content("a")), ["first", "second"]);
  await finishOneWrite();
  await sent;
  stop();
});

test("a chat left again before its write ends stays until the write is done", async () => {
  const store = await leftWithPendingWrite();
  store.retain(new Set(["a"]));
  store.retain(new Set(["b"]));
  await settle();
  assert.deepEqual(texts(store.content("a")), ["first"]);
  await finishOneWrite();
  assert.equal(store.content("a"), undefined);
});
