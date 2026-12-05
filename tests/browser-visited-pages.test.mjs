import assert from "node:assert/strict";
import { test } from "node:test";
import { browserToolFixture } from "./browser-tool-fixture.mjs";
import { BROWSER_TEST_TIMEOUT } from "./browser-harness.mjs";

const ALPHA = `<title>Alpha guide</title><meta name="description" content="How alpha pages work"><h1>Alpha</h1><p>Alpha body.</p>`;
const BETA = `<title>Beta notes</title><meta property="og:description" content="Notes on beta"><h1>Beta</h1><p>Beta body.</p>`;

test(
  "pages the agent read or opened are listed once, with their description",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const fixture = await browserToolFixture((request, response) => {
      if (request.url === "/go") {
        response.writeHead(302, { Location: "/beta" }).end();
        return true;
      }
      const pages = { "/alpha": ALPHA, "/beta": BETA };
      if (!pages[request.url]) return false;
      response
        .writeHead(200, { "Content-Type": "text/html" })
        .end(pages[request.url]);
      return true;
    });
    try {
      const alpha = await fixture.open("/alpha");
      const texts = await fixture.run([
        { name: "read", args: { source: `tab:${alpha}` } },
        { name: "read", args: { source: `${fixture.baseUrl}/go` } },
        { name: "read", args: { source: `${fixture.baseUrl}/beta#again` } },
        { name: "read", args: { source: "visited" } },
      ]);
      const listing = texts.at(-1);
      const lines = listing
        .split("\n")
        .filter((line) => line.includes("http:"));
      assert.equal(lines.length, 2, listing);
      assert.match(
        lines[0],
        new RegExp(
          `^Alpha guide \\| ${fixture.baseUrl.replaceAll(".", "\\.")}/alpha \\| How alpha pages work`,
        ),
      );
      assert.match(lines[1], /^Beta notes \| .*\/beta \| Notes on beta/);
      const sources = (await fixture.outputs())
        .flatMap((item) => item.output._sources ?? [])
        .map((source) => source.id);
      assert.deepEqual([...new Set(sources)], ["source_1", "source_2"]);
    } finally {
      await fixture.close();
    }
  },
);
