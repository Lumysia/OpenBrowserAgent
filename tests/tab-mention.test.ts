import assert from "node:assert/strict";
import { test } from "node:test";
import {
  insertTabMention,
  mentionableTabs,
  tabMentionText,
  tabMentionTrigger,
} from "../entrypoints/sidepanel/tab-mention";
import { TAB_MENTION_TITLE_MAX_CHARS } from "../src/shared/config";

const tab = (id: number, title: string, url = `https://site${id}.test/`) => ({
  id,
  title,
  url,
});

test("an @ at the start or after a space opens a mention, with the word typed so far", () => {
  assert.deepEqual(tabMentionTrigger("@", 1), { start: 0, end: 1, query: "" });
  assert.deepEqual(tabMentionTrigger("compare @pri", 12), {
    start: 8,
    end: 12,
    query: "pri",
  });
  assert.deepEqual(tabMentionTrigger("a\n@x and more", 4), {
    start: 2,
    end: 4,
    query: "x",
  });
});

test("an @ inside a word, an address or after the caret opens nothing", () => {
  assert.equal(tabMentionTrigger("me@example.com", 14), undefined);
  assert.equal(tabMentionTrigger("see @pricing now", 16), undefined);
  assert.equal(tabMentionTrigger("see @pricing now", 3), undefined);
  assert.equal(tabMentionTrigger("no mention", 10), undefined);
});

test("only tabs the agent can read are listed, filtered by title or address", () => {
  const tabs = [
    tab(1, "Pricing – Acme"),
    tab(2, "Docs", "https://docs.test/guide"),
    tab(3, "Settings", "chrome://settings"),
    tab(4, "New tab", "chrome://newtab/"),
    tab(5, "about:blank", "about:blank"),
  ];
  assert.deepEqual(
    mentionableTabs(tabs, "").map((item) => item.id),
    [1, 2],
  );
  assert.deepEqual(
    mentionableTabs(tabs, "PRIC").map((item) => item.id),
    [1],
  );
  assert.deepEqual(
    mentionableTabs(tabs, "guide").map((item) => item.id),
    [2],
  );
  assert.deepEqual(mentionableTabs(tabs, "settings"), []);
});

test("a picked tab replaces the typed word with its title and the caret lands after it", () => {
  const trigger = tabMentionTrigger("compare @pri with", 12)!;
  const next = insertTabMention(
    "compare @pri with",
    trigger,
    "Pricing  –\nAcme",
  );
  assert.equal(next.text, "compare @Pricing – Acme with");
  assert.equal(next.caret, "compare @Pricing – Acme ".length);

  const end = insertTabMention("@", tabMentionTrigger("@", 1)!, "Docs");
  assert.equal(end.text, "@Docs ");
  assert.equal(end.caret, end.text.length);
});

test("a pick inside a word replaces the whole word", () => {
  const trigger = tabMentionTrigger("see @pricing now", 8)!;
  assert.deepEqual(trigger, { start: 4, end: 12, query: "pri" });
  assert.equal(
    insertTabMention("see @pricing now", trigger, "Acme").text,
    "see @Acme now",
  );
});

test("an @ right after Chinese, Japanese or Korean text opens a mention", () => {
  for (const [text, query] of [
    ["请比较@价", "价"],
    ["これと@", ""],
    ["이거랑@탭", "탭"],
    ["（@a", "a"],
  ] as const)
    assert.equal(tabMentionTrigger(text, text.length)?.query, query, text);
  assert.equal(tabMentionTrigger("abc@def", 7), undefined);
});

test("a long title is cut on a whole character, never through an emoji", () => {
  const long = tabMentionText("x".repeat(200));
  assert.equal(long.length, 1 + TAB_MENTION_TITLE_MAX_CHARS + 1);
  const emoji = tabMentionText("🙂".repeat(TAB_MENTION_TITLE_MAX_CHARS));
  assert.doesNotMatch(emoji, /[\ud800-\udbff]\s*$|^@[\udc00-\udfff]/);
  assert.ok(emoji.startsWith("@🙂"));
  assert.ok(emoji.length <= 2 + TAB_MENTION_TITLE_MAX_CHARS);
  assert.equal(tabMentionText("https://a.test/p"), "@https://a.test/p ");
});
