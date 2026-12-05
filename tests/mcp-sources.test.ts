import assert from "node:assert/strict";
import { test } from "node:test";
import { mcpResultView } from "../src/shared/mcp-sources";

const sources = (result: unknown) =>
  mcpResultView({ result }).sources.map(({ title, url, snippet }) => ({
    title,
    url,
    ...(snippet ? { snippet } : {}),
  }));
const text = (value: string) => ({ content: [{ type: "text", text: value }] });

test("resource links and embedded resources are sources", () => {
  assert.deepEqual(
    sources({
      content: [
        {
          type: "resource_link",
          uri: "https://a.example/",
          name: "a",
          title: "Page A",
          description: "About A.",
        },
        {
          type: "resource",
          resource: { uri: "https://b.example/", text: "Body of B." },
        },
        { type: "resource_link", uri: "file:///etc/passwd", name: "local" },
      ],
    }),
    [
      { title: "Page A", url: "https://a.example/", snippet: "About A." },
      {
        title: "https://b.example/",
        url: "https://b.example/",
        snippet: "Body of B.",
      },
    ],
  );
});

test("structured content lists its results with URLs, whatever the list is called", () => {
  assert.deepEqual(
    sources({
      content: [],
      structuredContent: {
        hits: [
          { link: "https://a.example/", name: "A", summary: "Sum." },
          { id: 2 },
        ],
        total: 1,
      },
    }),
    [{ title: "A", url: "https://a.example/", snippet: "Sum." }],
  );
});

test("each line that holds one link is a result, titled by the line above it", () => {
  const result = text(
    [
      "Title: First result",
      "URL: https://one.example/a",
      "Published: 2024-05-01",
      "Highlights:",
      "The first page says something long enough to keep as its snippet text.",
      "",
      "---",
      "",
      "# Second result",
      "https://two.example/b",
      "Second text.",
      "",
      "- [Third](https://three.example/)",
      "- <https://four.example/>",
    ].join("\n"),
  );
  assert.deepEqual(sources(result), [
    {
      title: "First result",
      url: "https://one.example/a",
      snippet:
        "The first page says something long enough to keep as its snippet text.",
    },
    {
      title: "Second result",
      url: "https://two.example/b",
      snippet: "Second text.",
    },
    { title: "Third", url: "https://three.example/" },
    { title: "https://four.example/", url: "https://four.example/" },
  ]);
});

test("links inside prose are not sources, and a page found twice is one source", () => {
  assert.deepEqual(
    sources(
      text(
        "See https://inline.example/ and [this](https://md.example/) for more.",
      ),
    ),
    [],
  );
  assert.equal(
    sources({
      content: [
        { type: "text", text: "https://same.example/" },
        { type: "resource_link", uri: "https://same.example/", name: "s" },
      ],
    }).length,
    1,
  );
});

const view = (result: unknown) => mcpResultView({ result });

test("labelled result blocks keep their highlights out of the source list", () => {
  const result = text(
    [
      "Title: Express shipping API",
      "URL: https://docs.example/express",
      "Published: 2024-05-01",
      "Author: Docs team",
      "Highlights:",
      "Use the endpoint below to track a parcel.",
      "...",
      "https://api.example/openapi-api",
      "...",
      "More text after the link.",
      "",
      "---",
      "",
      "Title: Second page",
      "Author: Someone",
      "URL: https://two.example/b",
      "Highlights:",
      "Second highlight.",
    ].join("\n"),
  );
  assert.deepEqual(sources(result), [
    {
      title: "Express shipping API",
      url: "https://docs.example/express",
      snippet:
        "Use the endpoint below to track a parcel. https://api.example/openapi-api More text after the link.",
    },
    {
      title: "Second page",
      url: "https://two.example/b",
      snippet: "Second highlight.",
    },
  ]);
});

test("results sent as JSON text are parsed, whatever the nesting or the list's name", () => {
  const found = [
    {
      title: "Parallel hit",
      url: "https://p.example/",
      excerpts: ["First excerpt.", "Second excerpt."],
    },
    { name: "Tiny hit", link: "https://t.example/", snippet: "A snippet." },
  ];
  const wrapped = (value: unknown) => text(JSON.stringify(value));
  const expected = [
    {
      title: "Parallel hit",
      url: "https://p.example/",
      snippet: "First excerpt. Second excerpt.",
    },
    { title: "Tiny hit", url: "https://t.example/", snippet: "A snippet." },
  ];
  assert.deepEqual(
    sources(wrapped({ search_id: "s1", results: found })),
    expected,
  );
  assert.deepEqual(
    sources(wrapped({ data: { web: found }, success: true })),
    expected,
  );
  assert.deepEqual(sources(wrapped(found)), expected);
  assert.deepEqual(
    sources(
      wrapped({ url: "https://page.example/", metadata: { title: "A page" } }),
    ),
    [{ title: "A page", url: "https://page.example/" }],
  );
  assert.deepEqual(sources(wrapped({ ok: true, count: 3 })), []);
});

test("JSON text is shown as readable text, and structured content that repeats it is not shown twice", () => {
  const payload = {
    results: [
      {
        title: "Page A",
        url: "https://a.example/",
        text: "Line one.\nLine two.",
        published: "2024-05-01",
        author: null,
      },
    ],
    total: 1,
  };
  const shown = view({
    content: [{ type: "text", text: JSON.stringify(payload) }],
    structuredContent: payload,
  }).text;
  assert.equal(
    shown,
    [
      "results:",
      "  - [Page A](https://a.example/)",
      "    text:",
      "      Line one.",
      "      Line two.",
      "    published: 2024-05-01",
      "total: 1",
    ].join("\n"),
  );
  assert.doesNotMatch(shown, /\\n|["{}]/);
  const only = view({ content: [], structuredContent: { total: 2 } }).text;
  assert.equal(only, "total: 2");
});

test("plain text, images and resources are shown without their raw data", () => {
  const shown = view({
    content: [
      { type: "text", text: "Done: 3 files." },
      { type: "image", mimeType: "image/png", data: "A".repeat(5000) },
      {
        type: "resource",
        resource: { uri: "https://r.example/doc", text: "Body." },
      },
    ],
  }).text;
  assert.equal(
    shown,
    "Done: 3 files.\n\n[image: image/png, 5000 characters of encoded data]\n\nhttps://r.example/doc\nBody.",
  );
  assert.equal(view({ content: [] }).text, "");
  assert.equal(view("plain").text, "plain");
});
