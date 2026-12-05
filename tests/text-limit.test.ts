import assert from "node:assert/strict";
import { test } from "node:test";
import { cutText, ellipsize, utf8Length } from "../src/shared/text-limit";

test("text is returned whole when it fits", () => {
  assert.equal(cutText("short", { maxChars: 5, maxBytes: 5 }), "short");
  assert.equal(cutText("", { maxChars: 1 }), "");
});

test("a cut never splits a character, an emoji sequence or a combined letter", () => {
  assert.equal(cutText("尾号6251的运单", { maxChars: 5 }), "尾号625");
  assert.equal(cutText("尾号6251", { maxBytes: 7 }), "尾号6");
  assert.equal(cutText("👨‍👩‍👧👨‍👩‍👧", { maxChars: 9 }), "👨‍👩‍👧");
  assert.equal(cutText("e\u0301e\u0301", { maxChars: 3 }), "e\u0301");
  assert.equal(cutText("😀😀😀", { maxChars: 3 }), "😀");
  const bytes = cutText("é".repeat(50), { maxBytes: 11 });
  assert.equal(utf8Length(bytes), 10);
});

test("a word cut ends between words, and falls back to characters inside one long word", () => {
  assert.equal(
    cutText("Find the invoice for order 6251", {
      maxChars: 20,
      boundary: "word",
    }),
    "Find the invoice for",
  );
  const chinese = cutText("查找尾号6251的运单查询记录", {
    maxChars: 9,
    boundary: "word",
  });
  assert.ok(chinese.length <= 9 && chinese.length >= 4, chinese);
  assert.equal(
    cutText("Supercalifragilisticexpialidocious", {
      maxChars: 10,
      boundary: "word",
    }),
    "Supercalif",
  );
});

test("ellipsize cuts at a word and marks it", () => {
  assert.equal(ellipsize("Short", 30), "Short");
  assert.equal(
    ellipsize("Track the shipment for order 6251 and report back", 30),
    "Track the shipment for order…",
  );
  const chinese = ellipsize("查找尾号6251的运单查询记录并整理成表格", 12);
  assert.ok(chinese.endsWith("…") && chinese.length <= 12, chinese);
  assert.ok(!chinese.includes("运…"), chinese);
});
