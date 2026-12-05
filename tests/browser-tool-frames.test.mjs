import assert from "node:assert/strict";
import { test } from "node:test";
import { browserToolFixture, ref } from "./browser-tool-fixture.mjs";
import { BROWSER_TEST_TIMEOUT, servePages } from "./browser-harness.mjs";

const FRAME_REF = /\bf\d+e\d+\b/;

function pages(crossOrigin) {
  return {
    "/frames": `<title>Frames</title>
<h1>Host page</h1>
<iframe id="editor" title="Rich text area" style="width:300px;height:60px"></iframe>
<iframe title="Signup form" src="${crossOrigin}/form" style="width:300px;height:90px"></iframe>
<iframe title="Outer" src="/outer" style="width:320px;height:110px"></iframe>
<iframe title="Guarded" src="${crossOrigin}/guarded" style="width:300px;height:60px"></iframe>
<div id="host"></div>
<script>
document.getElementById("host").attachShadow({ mode: "open" }).innerHTML =
  '<iframe title="Shadowed" src="/shadowed" style="width:300px;height:40px"></iframe>';
const doc = document.getElementById("editor").contentDocument;
doc.open();
doc.write('<body contenteditable="true"><p>Draft paragraph</p></body>');
doc.close();
</script>`,
    "/form": `<body style="margin:0">
<label>Nickname <input id="nick"></label>
<button onclick="document.getElementById('out').textContent = 'Saved ' + document.getElementById('nick').value">Save</button>
<p id="out"></p>`,
    "/outer": `<body style="margin:0"><p>Outer text</p>
<iframe title="Inner" src="${crossOrigin}/inner" style="width:300px;height:60px"></iframe>`,
    "/guarded": `<body style="margin:0">
<div contenteditable="true" aria-label="Guarded editor">Old</div>
<script>
document.querySelector("div").addEventListener("beforeinput", (event) => {
  if (!event.isTrusted) event.preventDefault();
});
</script>`,
    "/shadowed": `<p>Shadow frame text</p>`,
    "/inner": `<body style="margin:0">
<button onclick="this.textContent = 'Pressed deep'">Deep button</button>`,
  };
}

test(
  "page tools see and act inside same-origin, cross-origin and nested frames",
  { timeout: BROWSER_TEST_TIMEOUT },
  async (t) => {
    let served = {};
    const fixture = await browserToolFixture((request, response) =>
      servePages(served, request, response),
    );
    served = pages(fixture.baseUrl.replace("127.0.0.1", "localhost"));
    const { open } = fixture;
    const tabId = await open("/frames");
    const snapshot = async () =>
      (await fixture.run([{ name: "snapshot", args: { tabId } }]))[0];
    const act = (steps) => ({ name: "act", args: { tabId, steps } });
    try {
      await t.test("the snapshot includes every frame's content", async () => {
        const text = await snapshot();
        assert.match(text, /iframe "Rich text area":/);
        assert.match(text, /textbox \[f\d+e\d+\] value="Draft paragraph"/);
        assert.match(text, /textbox "Nickname" f\d+e\d+/);
        assert.match(text, /Outer text/);
        assert.match(
          text,
          /iframe "Inner" .*:\n\s+- button "Deep button" \[f\d+e\d+\]/,
        );
        assert.match(
          text,
          /iframe "Shadowed" .*:\n\s+- paragraph \[f\d+e\d+\]: Shadow frame text/,
        );
        assert.doesNotMatch(text, /content not included/);
      });

      await t.test("typing into an editor frame reads back", async () => {
        const text = await snapshot();
        const editor = text.match(/textbox \[(f\d+e\d+)\] value="Draft/)?.[1];
        assert.match(editor, FRAME_REF);
        const [typed, found, read] = await fixture.run([
          act([{ action: "type", ref: editor, text: "Hello from the agent" }]),
          { name: "find", args: { tabId, query: "Hello from the agent" } },
          { name: "read", args: { source: `tab:${tabId}` } },
        ]);
        assert.doesNotMatch(typed, /failed/);
        assert.match(found, /1 matching line/);
        assert.match(read, /Hello from the agent/);
      });

      await t.test(
        "an editor that ignores page-script typing in a cross-origin frame gets real input",
        async () => {
          const text = await snapshot();
          const [typed, found] = await fixture.run([
            act([
              {
                action: "type",
                ref: ref(text, 'textbox "Guarded editor"'),
                text: "Typed for real",
              },
            ]),
            { name: "find", args: { tabId, query: "Typed for real" } },
          ]);
          assert.doesNotMatch(typed, /failed/);
          assert.match(found, /1 matching line/);
        },
      );

      await t.test("a cross-origin form takes input and clicks", async () => {
        const text = await snapshot();
        const [done] = await fixture.run([
          act([
            {
              action: "type",
              ref: ref(text, 'textbox "Nickname"'),
              text: "Ada",
            },
            { action: "click", ref: ref(text, 'button "Save"') },
          ]),
        ]);
        assert.doesNotMatch(done, /failed/);
        assert.match(done, /Saved Ada/);
      });

      await t.test(
        "real clicks reach a nested cross-origin frame",
        async () => {
          const text = await snapshot();
          const [done, after] = await fixture.run([
            act([
              {
                action: "click",
                ref: ref(text, 'button "Deep button"'),
                trusted: true,
              },
            ]),
            { name: "find", args: { tabId, query: "Pressed deep" } },
          ]);
          assert.doesNotMatch(done, /failed/);
          assert.match(after, /1 matching line/);
        },
      );
    } finally {
      await fixture.close();
    }
  },
);
