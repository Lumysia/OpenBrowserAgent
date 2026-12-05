import assert from "node:assert/strict";
import { test } from "node:test";
import { contentOf } from "../src/shared/line-search";
import { frameOfRef, refPrefix } from "../src/shared/page-refs";
import { renderLines, stitchLines } from "../src/shared/snapshot-lines";

test("frame refs name their frame and top-frame refs stay plain", () => {
  assert.equal(refPrefix(0), "");
  assert.equal(refPrefix(7), "f7");
  assert.equal(frameOfRef("e12"), 0);
  assert.equal(frameOfRef("f7e12"), 7);
  assert.equal(frameOfRef("sel-1"), 0);
});

test("frame content goes under its iframe line, missing content is named", () => {
  const lines = [
    { depth: 0, text: "- heading [e1] h1: Host" },
    { depth: 0, text: '- iframe "Editor"', frame: { index: 0, url: "" } },
    { depth: 1, text: '- iframe "Ad"', frame: { index: 1, url: "" } },
  ];
  const child = [
    { depth: 0, text: "- paragraph [f6e1]:" },
    { depth: 1, text: "- text: Draft" },
  ];
  const stitched = stitchLines(lines, (slot) =>
    slot.index === 0 ? child : undefined,
  );
  assert.equal(
    renderLines({ lines: stitched }),
    [
      "- heading [e1] h1: Host",
      '- iframe "Editor":',
      "  - paragraph [f6e1]:",
      "    - text: Draft",
      '  - iframe "Ad" (content not included)',
    ].join("\n"),
  );
});

test("find ignores frame refs like other refs", () => {
  assert.doesNotMatch(contentOf('[button "Save" f7e2]'), /f7e2/);
  assert.doesNotMatch(contentOf("- paragraph [f7e3]: text"), /f7e3/);
});
