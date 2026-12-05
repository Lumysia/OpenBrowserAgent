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
    tab(1, "Pricing  –\nAcme"),
  );
  assert.equal(next.text, "compare @Pricing – Acme with");
  assert.equal(next.caret, "compare @Pricing – Acme ".length);

  const end = insertTabMention("@", tabMentionTrigger("@", 1)!, tab(2, "Docs"));
  assert.equal(end.text, "@Docs ");
  assert.equal(end.caret, end.text.length);
});

test("a long title is cut and a tab without one is named by its address", () => {
  const long = tabMentionText(tab(1, "x".repeat(200)));
  assert.equal(long.length, 1 + TAB_MENTION_TITLE_MAX_CHARS + 1);
  assert.equal(
    tabMentionText({ id: 5, url: "https://a.test/p" }),
    "@https://a.test/p ",
  );
  assert.equal(tabMentionText({ id: 7 }), "@7 ");
});
