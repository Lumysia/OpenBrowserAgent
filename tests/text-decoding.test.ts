import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { CHARSET_ORIGIN, decodeText } from "../src/shared/text-decoding";
import { readTool } from "../src/background/tools/read";
import type { ToolContext } from "../src/background/tools/types";
import { swapChrome } from "./fake-chrome";
import { testLimits } from "./test-limits";

afterEach(() => mock.restoreAll());

const SIGNED = Uint8Array.from([210, 209, 199, 169, 202, 213]);
const ORDERED = Uint8Array.from([
  201, 204, 198, 183, 210, 209, 190, 173, 207, 194, 181, 165,
]);
const RARE_GB18030 = Uint8Array.from([149, 50, 130, 54]);

const ascii = (text: string) => new TextEncoder().encode(text);
const join = (...parts: Uint8Array[]) => {
  const bytes = new Uint8Array(
    parts.reduce((sum, part) => sum + part.length, 0),
  );
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
};
const gbkJson = join(ascii('{"status":"'), SIGNED, ascii('"}'));

test("decodes by BOM, then the header, then the document's own declaration", () => {
  const header = decodeText(gbkJson, {
    contentType: "application/json;charset=GBK",
  });
  assert.equal(header.text, '{"status":"已签收"}');
  assert.equal(header.origin, CHARSET_ORIGIN.header);

  const meta = decodeText(
    join(ascii('<html><head><meta charset="gb2312"></head><body>'), ORDERED),
    { contentType: "text/html" },
  );
  assert.match(meta.text, /商品已经下单$/);
  assert.equal(meta.origin, CHARSET_ORIGIN.document);

  const httpEquiv = decodeText(
    join(
      ascii(
        '<meta http-equiv="Content-Type" content="text/html; charset=gbk"><p>',
      ),
      SIGNED,
    ),
    { contentType: "text/html" },
  );
  assert.match(httpEquiv.text, /已签收$/);

  const xml = decodeText(
    join(ascii('<?xml version="1.0" encoding="GB18030"?><a>'), RARE_GB18030),
    { contentType: "application/xml" },
  );
  assert.equal(xml.text, '<?xml version="1.0" encoding="GB18030"?><a>𠀀');
  assert.equal(xml.charset, "gb18030");

  const bom = decodeText(
    join(Uint8Array.from([0xef, 0xbb, 0xbf]), ascii("ok")),
    {
      contentType: "text/plain;charset=gbk",
    },
  );
  assert.equal(bom.text, "ok");
  assert.equal(bom.origin, CHARSET_ORIGIN.bom);
});

test("a meta tag inside JSON or an unknown label does not count as a declaration", () => {
  const json = decodeText(
    join(
      ascii('{"html":"<meta charset=\\"gbk\\">","v":"'),
      ascii("é"),
      ascii('"}'),
    ),
    { contentType: "application/json; charset=nonsense" },
  );
  assert.equal(json.origin, CHARSET_ORIGIN.utf8);
});

test("undeclared bytes use strict UTF-8, then the given fallback, then say they are invalid", () => {
  const utf8 = decodeText(ascii("已签收"), { fallback: "gbk" });
  assert.equal(utf8.text, "已签收");
  assert.equal(utf8.origin, CHARSET_ORIGIN.utf8);

  const fallback = decodeText(gbkJson, { fallback: "GBK" });
  assert.equal(fallback.text, '{"status":"已签收"}');
  assert.equal(fallback.origin, CHARSET_ORIGIN.fallback);

  const invalid = decodeText(ORDERED, {});
  assert.equal(invalid.origin, CHARSET_ORIGIN.invalid);
  assert.match(invalid.text, /�/);

  const override = decodeText(ORDERED, {
    contentType: "text/plain;charset=utf-8",
    override: "gb18030",
  });
  assert.equal(override.text, "商品已经下单");
  assert.equal(override.origin, CHARSET_ORIGIN.override);
});

const context = (run: Record<string, unknown>) =>
  ({ run, toolCallId: "call", progress() {} }) as unknown as ToolContext;
const run = {
  limits: testLimits,
  agent: { toolGroups: ["pages"] },
  tab: { id: 7 },
};

function serve(body: Uint8Array, contentType: string) {
  mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(body as Uint8Array<ArrayBuffer>, {
        headers: { "Content-Type": contentType },
      }),
  );
}

test("read decodes JSON by its header charset and takes a charset override", async () => {
  serve(gbkJson, "application/json;charset=gbk");
  const declared = await readTool.execute(
    { source: "https://shop.test/api?id=1" },
    context(run),
  );
  assert.match(declared.text, /"status":"已签收"/);
  assert.equal(declared.details?.charset, "gbk");

  serve(ORDERED, "text/plain");
  const restore = swapChrome({ tabs: { query: async () => [] } });
  try {
    const garbled = await readTool.execute(
      { source: "https://shop.test/api?id=2" },
      context(run),
    );
    assert.match(garbled.text, /not valid UTF-8 and declare no character set/);
    const fixed = await readTool.execute(
      { source: "https://shop.test/api?id=2", charset: "gbk" },
      context(run),
    );
    assert.match(fixed.text, /商品已经下单/);
    const unknown = await readTool.execute(
      { source: "https://shop.test/api?id=2", charset: "klingon" },
      context(run),
    );
    assert.equal(unknown.isError, true);
  } finally {
    restore();
  }
});

test("undeclared bytes that are not UTF-8 take the character set of an open tab on the same origin", async () => {
  serve(gbkJson, "application/json");
  const scripted: number[] = [];
  const restore = swapChrome({
    tabs: {
      query: async () => [
        { id: 3, url: "https://other.test/" },
        { id: 5, url: "https://shop.test/orders" },
      ],
    },
    scripting: {
      executeScript: async ({ target }: { target: { tabId: number } }) => {
        scripted.push(target.tabId);
        return [{ result: "GBK" }];
      },
    },
  });
  try {
    const result = await readTool.execute(
      { source: "https://shop.test/api?id=3" },
      context(run),
    );
    assert.match(result.text, /"status":"已签收"/);
    assert.match(
      result.text,
      /Decoded as gbk, the character set of the open https:\/\/shop\.test page/,
    );
    assert.deepEqual(scripted, [5]);
  } finally {
    restore();
  }
});
