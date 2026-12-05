import assert from "node:assert/strict";
import { test } from "node:test";
import { parseHTML } from "linkedom";
import { metaDescription } from "../src/page/meta-description";

const page = (head: string) =>
  parseHTML(`<!doctype html><html><head>${head}</head><body></body></html>`)
    .document as unknown as Document;

test("the page description is the plain one, else the Open Graph one, with spaces collapsed", () => {
  assert.equal(
    metaDescription(
      page(
        `<meta property="og:description" content="Shared"><meta name="description" content=" Notes from a\n walk. ">`,
      ),
    ),
    "Notes from a walk.",
  );
  assert.equal(
    metaDescription(page(`<meta property="og:description" content="Shared">`)),
    "Shared",
  );
});

test("an empty description does not hide the other one, and no description is an empty string", () => {
  assert.equal(
    metaDescription(
      page(
        `<meta property="og:description" content="  "><meta name="description" content="Real">`,
      ),
    ),
    "Real",
  );
  assert.equal(
    metaDescription(
      page(
        `<meta name="description" content=""><meta property="og:description" content="Fallback">`,
      ),
    ),
    "Fallback",
  );
  assert.equal(metaDescription(page("")), "");
});
