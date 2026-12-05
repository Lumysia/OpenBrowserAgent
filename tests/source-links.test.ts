import assert from "node:assert/strict";
import { test } from "node:test";
import { linkedSources } from "../entrypoints/sidepanel/linked-sources";
import { createSendMessagePlan } from "../entrypoints/sidepanel/send-message-plan";
import { markSourceLink } from "../entrypoints/sidepanel/markdown-links";
import { createToolOutputs } from "../src/background/context/tool-outputs";
import { readTool } from "../src/background/tools/read";
import type { ToolContext } from "../src/background/tools/types";
import {
  findSource,
  mergeChatSources,
  normalizeSourceUrl,
  visitedListing,
} from "../src/shared/chat-sources";
import { VISITED_SNIPPET_MAX_CHARS } from "../src/shared/config";
import { siteLetter } from "../src/shared/favicon";
import { getMessages } from "../src/shared/i18n";
import type { ChatSource } from "../src/shared/types";
import { memoryArtifacts } from "./pi-runtime-helpers";
import { testLimits as limits } from "./test-limits";

const t = getMessages("en-US");

function withFavicons(allowed: boolean) {
  const target = globalThis as unknown as { chrome?: unknown };
  const before = target.chrome;
  target.chrome = {
    runtime: {
      getManifest: () => ({ permissions: allowed ? ["favicon"] : [] }),
      getURL: (path: string) => `chrome-extension://abc${path}`,
    },
  };
  return () => {
    target.chrome = before;
  };
}

const source = (
  id: string,
  url: string,
  extra: Partial<ChatSource> = {},
): ChatSource => ({
  id,
  kind: "page",
  title: `Page ${id}`,
  url,
  createdAt: 1,
  ...extra,
});

test("the hash is dropped and the query kept when comparing page addresses", () => {
  assert.equal(
    normalizeSourceUrl("https://a.test/p?x=1#top"),
    "https://a.test/p?x=1",
  );
  assert.notEqual(
    normalizeSourceUrl("https://a.test/p?x=1"),
    normalizeSourceUrl("https://a.test/p?x=2"),
  );
  assert.equal(normalizeSourceUrl(" not a url "), "not a url");
});

test("a page joins the list once, under the first id, whatever its hash", () => {
  const first = mergeChatSources(
    [],
    [source("x", "https://a.test/p#one"), source("y", "https://b.test/")],
  );
  assert.deepEqual(
    first.map((item) => item.id),
    ["source_1", "source_2"],
  );
  const again = mergeChatSources(first, [source("z", "https://a.test/p#two")]);
  assert.equal(again, first);
  assert.equal(findSource(again, "https://a.test/p")?.id, "source_1");
});

test("a search result later opened becomes a page and keeps its id", () => {
  const found = mergeChatSources(
    [],
    [source("x", "https://a.test/p", { kind: "search", title: "Result" })],
  );
  const opened = mergeChatSources(found, [
    source("y", "https://a.test/p", {
      title: "The real title",
      snippet: "About it",
    }),
  ]);
  assert.equal(opened.length, 1);
  assert.equal(opened[0].id, "source_1");
  assert.equal(opened[0].kind, "page");
  assert.equal(opened[0].title, "The real title");
  assert.equal(opened[0].snippet, "About it");
});

test("a redirected page is found under both addresses", () => {
  const list = mergeChatSources(
    [],
    [
      source("x", "https://b.test/final", {
        aliases: ["https://a.test/short"],
      }),
    ],
  );
  assert.equal(findSource(list, "https://a.test/short#x")?.id, "source_1");
  assert.equal(findSource(list, "https://b.test/final")?.id, "source_1");
  const later = mergeChatSources(list, [source("y", "https://a.test/short")]);
  assert.equal(later, list);
});

test("the visited listing shows title, address and a short description", () => {
  const long = "d".repeat(VISITED_SNIPPET_MAX_CHARS + 50);
  const listing = visitedListing([
    source("source_1", "https://a.test/", { snippet: long }),
    source("source_2", "https://b.test/", { kind: "search" }),
    { id: "source_3", kind: "file", title: "notes.txt", createdAt: 1 },
  ]);
  assert.deepEqual(listing.split("\n"), [
    `Page source_1 | https://a.test/ | ${"d".repeat(VISITED_SNIPPET_MAX_CHARS)}`,
    "Page source_2 [search result, not opened] | https://b.test/",
  ]);
});

test("links in an answer find the pages they point to, once each", () => {
  const list = [
    source("source_1", "https://a.test/p"),
    source("source_2", "https://b.test/"),
    source("source_3", "https://c.test/"),
  ];
  const text =
    "See [A](https://a.test/p#intro) and [again](https://a.test/p), [other](https://z.test/), [B](https://b.test/), ![img](https://c.test/) and `[x](https://c.test/)`.";
  assert.deepEqual(
    linkedSources(text, list).map((item) => item.id),
    ["source_1", "source_2"],
  );
  assert.deepEqual(linkedSources(text, []), []);
});

test("older answers with [[cite:...]] markers still list their sources", () => {
  const list = [
    source("source_1", "https://a.test/"),
    source("source_2", "https://b.test/"),
  ];
  assert.deepEqual(
    linkedSources("Facts [[cite:source_2]] [[cite:source_9]].", list).map(
      (item) => item.id,
    ),
    ["source_2"],
  );
});

test("a link to a visited page is marked as a source and one to an unvisited page is not", (context) => {
  context.after(withFavicons(true));
  const list = [
    source("source_1", "https://a.test/p"),
    source("source_2", "https://b.test/", { kind: "search" }),
  ];
  const anchor = (href: string) => `<a href="${href}">text</a>`;
  const visited = markSourceLink(
    anchor("https://a.test/p#x"),
    "https://a.test/p#x",
    list,
    t,
  );
  assert.match(visited, /^<a class="source-link[^"]*" data-source-kind="page"/);
  assert.match(
    visited,
    /--favicon:url\(&quot;chrome-extension:\/\/abc\/_favicon\/\?pageUrl=https%3A%2F%2Fa\.test%2Fp&amp;size=32&quot;\)/,
  );
  assert.doesNotMatch(visited, /link-unopened/);
  const searched = markSourceLink(
    anchor("https://b.test/"),
    "https://b.test/",
    list,
    t,
  );
  assert.match(searched, /data-source-kind="search"/);
  const unopened = markSourceLink(
    anchor("https://z.test/"),
    "https://z.test/",
    list,
    t,
  );
  assert.match(unopened, /^<a class="link-unopened" title="[^"]+" href=/);
  assert.equal(
    markSourceLink(anchor("#note"), "#note", list, t),
    anchor("#note"),
  );
  assert.equal(
    markSourceLink(anchor("mailto:a@b.test"), "mailto:a@b.test", list, t),
    anchor("mailto:a@b.test"),
  );
});

test("read source=visited lists the pages opened or found in the chat", async () => {
  const visited = {
    current: [
      source("source_1", "https://a.test/", { snippet: "About A" }),
      source("source_2", "https://b.test/", { kind: "search" }),
    ],
  };
  const context = {
    run: { visited, limits },
  } as unknown as ToolContext;
  const result = await readTool.execute({ source: "visited" }, context);
  const outputs = createToolOutputs("chat", memoryArtifacts(), limits);
  const shown = await outputs.accept({
    toolCallId: "call",
    toolName: readTool.name,
    input: { source: "visited" },
    text: result.text,
    repeatable: false,
    bounded: readTool.boundedOutput,
  });
  assert.match(shown.text, /Page source_1 \| https:\/\/a\.test\/ \| About A/);
  assert.match(
    shown.text,
    /Page source_2 \[search result, not opened\] \| https:\/\/b\.test\//,
  );
  const none = await readTool.execute({ source: "visited" }, {
    run: { visited: { current: [] }, limits },
  } as unknown as ToolContext);
  assert.match(none.text, /No pages visited yet/);
});

test("without the favicon permission a source link carries the site's first letter as its icon", (context) => {
  context.after(withFavicons(false));
  const list = [source("source_1", "https://a.test/p")];
  const marked = markSourceLink(
    '<a href="https://a.test/p">text</a>',
    "https://a.test/p",
    list,
    t,
  );
  assert.match(
    marked,
    /^<a class="source-link source-favicon" data-source-kind="page" style="--favicon:url\(&quot;data:image\/svg\+xml/,
  );
  assert.match(marked, />A<\/text>|%3EA%3C%2Ftext%3E/);
});

test("the fallback letter comes from the site name", () => {
  assert.equal(siteLetter("https://www.example.org/x"), "E");
  assert.equal(siteLetter("https://docs.rs/"), "D");
  assert.equal(siteLetter("https://日本.test/"), undefined);
  assert.equal(siteLetter("not a url"), undefined);
});

test("pages the user attached or selected from join the chat's list when a message is sent", () => {
  const chat = {
    id: "c",
    title: "c",
    createdAt: 1,
    updatedAt: 1,
    messages: [],
    sources: [source("source_1", "https://a.test/p")],
  };
  const plan = createSendMessagePlan({
    chat,
    text: "Summarise",
    t,
    context: "",
    sources: chat.sources,
    sentTabs: [
      { id: 4, title: "Docs", url: "https://docs.test/start#top" },
      { id: 5, title: "Same", url: "https://a.test/p" },
      { id: 6, title: "Settings", url: "chrome://settings" },
    ],
    sentElements: [],
    sentTexts: [
      {
        text: "quote",
        tabId: 7,
        pageTitle: "Quoted",
        pageUrl: "https://q.test/",
      },
    ],
    sentAttachments: [],
  });
  assert.deepEqual(
    plan.nextChat.sources?.map((item) => [item.id, item.title]),
    [
      ["source_1", "Page source_1"],
      ["source_2", "Docs"],
      ["source_3", "Quoted"],
    ],
  );
  assert.deepEqual(plan.userMessage.metadata?.sources, plan.nextChat.sources);
});
