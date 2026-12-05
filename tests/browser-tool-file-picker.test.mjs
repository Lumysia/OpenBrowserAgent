import assert from "node:assert/strict";
import { test } from "node:test";
import { browserToolFixture, ref } from "./browser-tool-fixture.mjs";
import { BROWSER_TEST_TIMEOUT, servePages } from "./browser-harness.mjs";

const DETACHED =
  "const input = document.createElement('input'); input.type = 'file'; input.click()";

function pages(crossOrigin) {
  return {
    "/pickers": `<title>Pickers</title>
<input id="file" type="file" style="position:absolute;left:-9999px">
<button onclick="${DETACHED}">Detached input</button>
<button onclick="document.getElementById('file').showPicker()">Show picker</button>
<button onclick="showOpenFilePicker().catch(() => {})">Open file handle</button>
<button onclick="setTimeout(() => { ${DETACHED} }, 250)">Later</button>
<iframe title="Widget" src="${crossOrigin}/widget" style="width:300px;height:50px"></iframe>`,
    "/widget": `<body style="margin:0"><button onclick="${DETACHED}">Attach in frame</button>`,
  };
}

test(
  "real clicks never open the system file picker",
  { timeout: BROWSER_TEST_TIMEOUT },
  async (t) => {
    let served = {};
    const fixture = await browserToolFixture((request, response) =>
      servePages(served, request, response),
    );
    served = pages(fixture.baseUrl.replace("127.0.0.1", "localhost"));
    try {
      const tabId = await fixture.open("/pickers");
      const [snapshot] = await fixture.run([
        { name: "snapshot", args: { tabId } },
      ]);
      const click = (label) => ({
        name: "act",
        args: {
          tabId,
          steps: [
            { action: "click", ref: ref(snapshot, label), trusted: true },
          ],
        },
      });
      for (const label of [
        'button "Detached input"',
        'button "Show picker"',
        'button "Open file handle"',
        'button "Attach in frame"',
      ])
        await t.test(label, async () => {
          const [result] = await fixture.run([click(label)]);
          assert.match(result, /This click opens the system file picker/);
        });
      await t.test("a picker opened after the step", async () => {
        const [result] = await fixture.run([click('button "Later"')]);
        assert.match(
          result,
          /the page tried to open the system file picker; it was kept closed/,
        );
      });
    } finally {
      await fixture.close();
    }
  },
);
