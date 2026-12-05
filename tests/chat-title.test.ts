import assert from "node:assert/strict";
import { test } from "node:test";
import { compactTitle } from "../src/background/chat-title";
import {
  GENERATED_TITLE_MAX_CJK_CHARS,
  GENERATED_TITLE_MAX_LENGTH,
  GENERATED_TITLE_MAX_WORDS,
} from "../src/shared/config";

test("compactTitle strips wrappers and trailing punctuation", () => {
  assert.equal(compactTitle('"Plan a trip."\n'), "Plan a trip");
  assert.equal(compactTitle("  \n "), "");
});

test("compactTitle limits words, or characters for unspaced scripts", () => {
  const words = Array.from({ length: 20 }, (_, i) => `w${i}`).join(" ");
  assert.equal(
    compactTitle(words).split(" ").length,
    GENERATED_TITLE_MAX_WORDS,
  );
  const cut = compactTitle("今天 天气怎么样我们一起去公园散步吧");
  assert.equal(cut, "今天天气怎么样我们…");
  assert.ok(cut.length <= GENERATED_TITLE_MAX_CJK_CHARS);
  assert.equal(compactTitle("今天天气怎么样"), "今天天气怎么样");
});

test("compactTitle cuts between words and shows that it cut", () => {
  const order = compactTitle("查找尾号6251的运单查询记录");
  assert.ok(order.endsWith("…"), order);
  assert.ok(order.length <= GENERATED_TITLE_MAX_CJK_CHARS);
  assert.ok("查找尾号6251的运单查询记录".startsWith(order.slice(0, -1)));
  const text =
    "Summarize international shipping regulations for electronic components imported";
  const long = compactTitle(text);
  assert.ok(long.length <= GENERATED_TITLE_MAX_LENGTH);
  assert.ok(long.endsWith("…"), long);
  assert.ok(text.startsWith(`${long.slice(0, -1)} `), long);
  assert.equal(compactTitle("Plan a trip to Lisbon"), "Plan a trip to Lisbon");
  assert.match(compactTitle("😀".repeat(60)), /^(😀)+…$/u);
});
