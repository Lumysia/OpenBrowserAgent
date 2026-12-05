import assert from "node:assert/strict";
import { test } from "node:test";
import { createEditMessageDraft } from "../entrypoints/sidepanel/edit-message";
import { mergeChatSources } from "../src/shared/chat-sources";
import {
  CHAT_PART_STATE,
  toolPartType,
  type Chat,
  type ChatMessage,
  type ChatSource,
} from "../src/shared/types";
import { TOOL_OUTPUT_SOURCES } from "../src/shared/tool-results";

const page = (id: string, url: string): ChatSource => ({
  id,
  kind: "page",
  title: id,
  url,
  createdAt: 1,
});

const first = page("source_1", "https://a.test/");
const second = page("source_2", "https://b.test/");
const third = page("source_3", "https://c.test/");

const message = (
  id: string,
  role: ChatMessage["role"],
  extra: Partial<ChatMessage> = {},
): ChatMessage => ({ id, role, content: id, createdAt: 1, ...extra });

const readPart = (found: ChatSource[]) => ({
  id: "p",
  type: toolPartType("read"),
  toolName: "read",
  state: CHAT_PART_STATE.outputAvailable,
  output: { [TOOL_OUTPUT_SOURCES]: found },
});

test("rewinding keeps the pages found before the edited message, and a new page does not reuse an id", () => {
  const chat: Chat = {
    id: "c",
    title: "c",
    createdAt: 1,
    updatedAt: 1,
    sources: [first, second, third],
    messages: [
      message("u1", "user"),
      message("a1", "assistant", { parts: [readPart([first])] }),
      message("u2", "user", { metadata: { sources: [first] } }),
      message("a2", "assistant", { parts: [readPart([second])] }),
      message("u3", "user", { metadata: { sources: [first, second] } }),
      message("a3", "assistant", { parts: [readPart([third])] }),
    ],
  };
  const draft = createEditMessageDraft({
    chat,
    message: chat.messages[4],
    attachments: [],
  })!;
  assert.deepEqual(
    draft.sourcesBefore.map((item) => item.id),
    ["source_1", "source_2"],
  );
  const rewound = createEditMessageDraft({
    chat,
    message: chat.messages[2],
    attachments: [],
  })!;
  assert.deepEqual(
    rewound.sourcesBefore.map((item) => item.id),
    ["source_1"],
  );
  const gap = mergeChatSources([first, third], [page("", "https://d.test/")]);
  assert.deepEqual(
    gap.map((item) => item.id),
    ["source_1", "source_3", "source_4"],
  );
});

test("a list a previous version stored, with hashes and no aliases, merges and matches under the new rules", () => {
  const stored: ChatSource[] = [
    page("source_1", "https://a.test/post#comments"),
    { ...page("source_2", "https://b.test/?q=1"), kind: "search" },
    { id: "source_3", kind: "file", title: "notes.txt", createdAt: 1 },
  ];
  const same = mergeChatSources(stored, [page("", "https://a.test/post")]);
  assert.equal(same, stored);
  const joined = mergeChatSources(stored, [
    { ...page("", "https://b.test/?q=1"), title: "B", snippet: "About B" },
    page("", "https://b.test/?q=2"),
  ]);
  assert.deepEqual(
    joined.map((item) => [item.id, item.kind, item.url ?? null]),
    [
      ["source_1", "page", "https://a.test/post#comments"],
      ["source_2", "page", "https://b.test/?q=1"],
      ["source_3", "file", null],
      ["source_4", "page", "https://b.test/?q=2"],
    ],
  );
  assert.equal(joined[1].snippet, "About B");
});
