import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const JUSTIFICATION_LIMIT = 1000;
const LISTING_DIR = "store/listing";
const BRAND_NAMES = [
  "OpenAI",
  "ChatGPT",
  "Anthropic",
  "Claude",
  "Gemini",
  "Codex",
  "OpenCode",
  "OpenRouter",
  "DeepSeek",
  "Ollama",
  "Mistral",
  "Google",
  "Microsoft",
];

function listing(file: string) {
  return readFileSync(`${LISTING_DIR}/${file}`, "utf8");
}

test("each permission justification fits the dashboard's character limit", () => {
  const practices = readFileSync("store/privacy-practices.txt", "utf8");
  const sections = [
    ...practices.matchAll(/^== (.+?) ==\n([\s\S]*?)(?=\n\n)/gm),
  ];
  assert.ok(sections.length > 10);
  for (const [, name, text] of sections)
    assert.ok(
      text.length < JUSTIFICATION_LIMIT,
      `${name} has ${text.length} characters`,
    );
});

test("every store listing has the same line count as the English one", () => {
  const lines = (text: string) => text.split("\n").length;
  const expected = lines(listing("en-US.txt"));
  for (const file of readdirSync(LISTING_DIR))
    assert.equal(lines(listing(file)), expected, file);
});

test("the store listings name no third-party brand", () => {
  for (const file of readdirSync(LISTING_DIR))
    for (const brand of BRAND_NAMES)
      assert.ok(!listing(file).includes(brand), `${file} names ${brand}`);
});
