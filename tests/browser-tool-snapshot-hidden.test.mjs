import assert from "node:assert/strict";
import { test } from "node:test";
import { browserToolFixture, ref } from "./browser-tool-fixture.mjs";
import { BROWSER_TEST_TIMEOUT } from "./browser-harness.mjs";

const AVATAR =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80"/></svg>',
  );

const PAGES = {
  "/menus": `<title>Menus</title>
<button>Account</button>
<ul style="opacity:0;position:absolute"><li><a href="/logout">Log out faded</a></li></ul>
<div style="max-height:0;overflow:hidden"><button>Log out folded</button></div>
<button>Visible action</button>
<img src="${AVATAR}" width="80" height="80">
<img src="${AVATAR}" width="80" height="80" alt="">
<p><svg width="12" height="12"><title>Views</title><circle r="5"/></svg> 60.9K <svg width="12" height="12" aria-hidden="true"><circle r="5"/></svg> 525</p>`,
  "/upload": `<title>Upload</title>
<label for="file">Attach a file</label>
<input id="file" type="file" style="opacity:0">
<button id="pick" onclick="document.getElementById('file').click()">Choose file</button>
<p id="chosen"></p>
<script>
document.getElementById("file").addEventListener("change", (event) => {
  document.getElementById("chosen").textContent = "Chosen: " + [...event.target.files].map((file) => file.name + " " + file.size).join(", ");
});
</script>`,
};

test(
  "snapshots leave out what cannot be seen, and file inputs take uploads",
  { timeout: BROWSER_TEST_TIMEOUT },
  async (t) => {
    const fixture = await browserToolFixture((request, response) => {
      if (!PAGES[request.url]) return false;
      response
        .writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
        .end(PAGES[request.url]);
      return true;
    });
    const { open } = fixture;
    const snapshotOf = async (tabId) =>
      (await fixture.run([{ name: "snapshot", args: { tabId } }]))[0];
    try {
      await t.test(
        "faded and folded menus are left out; unnamed pictures and named icons stay",
        async () => {
          const snapshot = await snapshotOf(await open("/menus"));
          assert.match(snapshot, /button "Visible action"/);
          assert.doesNotMatch(snapshot, /Log out/);
          assert.equal(snapshot.match(/img \(no alt\) e\d+/g)?.length, 1);
          assert.match(snapshot, /\[img "Views"\] 60\.9K 525/);
        },
      );

      await t.test(
        "a file input is labelled, a click on it is refused, and upload sets it",
        async () => {
          const tabId = await open("/upload");
          const snapshot = await snapshotOf(tabId);
          assert.match(
            snapshot,
            /file input "Attach a file" e\d+ no file chosen \(set it with the upload action\)/,
          );
          const input = ref(snapshot, "file input");
          const act = (steps) => ({ name: "act", args: { tabId, steps } });
          const [direct, indirect, uploaded] = await fixture.run([
            act([{ action: "click", ref: input }]),
            act([
              { action: "click", ref: ref(snapshot, 'button "Choose file"') },
            ]),
            act([{ action: "upload", ref: input, files: ["tab"] }]),
          ]);
          assert.match(direct, /opens the system file picker/);
          assert.match(indirect, /This click opens the system file picker/);
          assert.match(uploaded, /chose Upload\.md/);
          assert.match(uploaded, /Chosen: Upload\.md \d+/);
        },
      );
    } finally {
      await fixture.close();
    }
  },
);
