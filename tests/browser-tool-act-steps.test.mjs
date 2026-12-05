import assert from "node:assert/strict";
import { test } from "node:test";
import { browserToolFixture, ref } from "./browser-tool-fixture.mjs";
import { BROWSER_TEST_TIMEOUT } from "./browser-harness.mjs";

const PAGES = {
  "/orders": `<title>Orders</title>
<ul>${[1, 2, 3]
    .map(
      (id) =>
        `<li>Order ${id} <span class="trace" data-id="${id}" tabindex="0" role="button">Logistics ${id}</span></li>`,
    )
    .join("")}</ul>
<script>
let layer;
for (const trace of document.querySelectorAll(".trace")) {
  trace.addEventListener("mouseenter", () => {
    layer?.remove();
    layer = document.createElement("div");
    layer.style = "position:absolute;left:200px;top:20px;background:#ffe";
    layer.textContent = "Loading…";
    document.body.append(layer);
    const shown = layer;
    setTimeout(() => { shown.textContent = "Tracking number YT000" + trace.dataset.id; }, 300);
  });
  trace.addEventListener("mouseleave", () => { layer?.remove(); layer = undefined; });
}
</script>`,
  "/carousel": `<title>Carousel</title>
<div style="width:300px;height:80px;overflow:hidden"><p id="slide">Slide 0</p></div>
<button id="dead">Search</button>
<select id="pick"><option>Option 1</option><option>Option 2</option></select>
<script>
let slide = 0;
setInterval(() => { document.getElementById("slide").textContent = "Slide " + ++slide; }, 300);
</script>`,
  "/keys": `<title>Keys</title><input id="field"><p id="result">You entered:</p>
<script>
document.addEventListener("keydown", (event) => {
  document.getElementById("result").textContent = "You entered: " + event.key + " " + event.code + " " + event.which;
});
</script>`,
  "/scroller": `<title>Scroller</title>
<style>html,body{margin:0;height:100%;overflow:hidden}#feed{height:100%;overflow-y:auto}</style>
<div id="feed">${Array.from(
    { length: 60 },
    (_, index) => `<p style="height:40px;margin:0">Item ${index}</p>`,
  ).join("")}</div>`,
  "/point": `<title>Point</title>
<style>body{margin:0}#avatar{position:absolute;left:20px;top:20px;width:100px;height:100px;background:#ccd}
#list{position:absolute;left:200px;top:20px;width:200px;height:120px;overflow-y:auto}
#source{position:absolute;left:20px;top:200px;width:60px;height:60px;background:#dcc}
#target{position:absolute;left:300px;top:200px;width:100px;height:100px;background:#cdc}</style>
<div id="avatar"></div>
<div id="list">${Array.from(
    { length: 30 },
    (_, index) => `<p style="height:30px;margin:0">Row ${index}</p>`,
  ).join("")}</div>
<div id="source"></div><div id="target"></div><p id="log" style="position:absolute;left:450px;top:20px">Idle</p>
<script>
const log = (text) => { document.getElementById("log").textContent = text; };
document.getElementById("avatar").addEventListener("mouseenter", () => log("Profile of user 1"));
let dragging = false;
document.getElementById("source").addEventListener("mousedown", () => { dragging = true; });
addEventListener("mouseup", (event) => {
  if (!dragging) return;
  dragging = false;
  const target = document.elementFromPoint(event.clientX, event.clientY);
  log(target?.id === "target" ? "Dropped on target" : "Dropped elsewhere");
});
</script>`,
  "/upload": `<title>Upload</title>
<input type="file" id="file"><label for="file">Choose a file</label>
<button id="attach">Attach</button><p id="picked">None</p>
<script>
document.getElementById("attach").addEventListener("click", () => document.getElementById("file").click());
document.getElementById("file").addEventListener("change", (event) => {
  document.getElementById("picked").textContent = "Picked " + event.target.files[0].name;
});
</script>`,
};

test(
  "act reports changes per step, effects and real input",
  { timeout: BROWSER_TEST_TIMEOUT },
  async (t) => {
    const fixture = await browserToolFixture((request, response) => {
      if (!PAGES[request.url]) return false;
      response
        .writeHead(200, { "Content-Type": "text/html" })
        .end(PAGES[request.url]);
      return true;
    });
    const { open } = fixture;
    const snapshotOf = async (tabId) =>
      (await fixture.run([{ name: "snapshot", args: { tabId } }]))[0];
    const act = (tabId, steps) => ({ name: "act", args: { tabId, steps } });
    try {
      await t.test(
        "each hover's popup is reported under its own step, after it loads",
        async () => {
          const tabId = await open("/orders");
          const snapshot = await snapshotOf(tabId);
          const [result] = await fixture.run([
            act(
              tabId,
              [1, 2, 3].map((id) => ({
                action: "hover",
                ref: ref(snapshot, `Logistics ${id}`),
              })),
            ),
          ]);
          const sections = result.split(/^After step /m).slice(1);
          assert.equal(sections.length, 3, result);
          sections.forEach((section, index) => {
            assert.match(
              section,
              new RegExp(`^${index + 1} \\(hover e\\d+\\):`),
            );
            assert.match(
              section,
              new RegExp(`Tracking number YT000${index + 1}`),
            );
            for (const other of [1, 2, 3].filter((id) => id !== index + 1))
              assert.doesNotMatch(section, new RegExp(`YT000${other}`));
          });
        },
      );

      await t.test(
        "a click with no effect says so; a carousel is not an effect; a select is",
        async () => {
          const tabId = await open("/carousel");
          const snapshot = await snapshotOf(tabId);
          const [dead, picked] = await fixture.run([
            act(tabId, [
              { action: "click", ref: ref(snapshot, 'button "Search"') },
            ]),
            act(tabId, [
              {
                action: "select",
                ref: ref(snapshot, "combobox"),
                value: "Option 2",
              },
            ]),
          ]);
          assert.match(
            dead,
            /Step 1 \(click e\d+\) had no effect: nothing on the page changed\. It used scripted input, which some pages ignore; trusted: true sends real input\./,
          );
          assert.doesNotMatch(dead, /Text changed|New text/);
          assert.match(
            dead,
            /Changing on its own, not counted as an effect: text: Slide \d+/,
          );
          assert.match(picked, /selected "Option 2"/);
          assert.doesNotMatch(picked, /No visible change|had no effect/);
        },
      );

      await t.test(
        "press sends key, code and the legacy key code",
        async () => {
          const tabId = await open("/keys");
          const snapshot = await snapshotOf(tabId);
          const field = ref(snapshot, "textbox");
          const [escape, f5] = await fixture.run([
            act(tabId, [{ action: "press", ref: field, key: "Escape" }]),
            act(tabId, [{ action: "press", ref: field, key: "F5" }]),
          ]);
          assert.match(escape, /You entered: Escape Escape 27/);
          assert.match(f5, /You entered: F5 F5 116/);
        },
      );

      await t.test(
        "scroll moves the element that scrolls and says when it is at the bottom",
        async () => {
          const tabId = await open("/scroller");
          await snapshotOf(tabId);
          const [bottom, again] = await fixture.run([
            act(tabId, [{ action: "scroll", direction: "bottom" }]),
            act(tabId, [{ action: "scroll", direction: "down" }]),
          ]);
          assert.match(
            bottom,
            /scrolled \d+px; div at y=\d+ of 2400px \(bottom\)/,
          );
          assert.match(
            again,
            /did not move: div at y=\d+ of 2400px \(bottom\)/,
          );
        },
      );

      await t.test(
        "hover, scroll and drag at a point from a screenshot",
        async () => {
          const tabId = await open("/point");
          await snapshotOf(tabId);
          const [shot] = await fixture.run([
            { name: "screenshot", args: { tabId } },
          ]);
          assert.match(shot, /viewport \d+x\d+ CSS px, at 1x/);
          const [hover, scroll, drag] = await fixture.run([
            act(tabId, [{ action: "hover", x: 70, y: 70 }]),
            act(tabId, [
              { action: "scroll", x: 300, y: 80, direction: "bottom" },
            ]),
            act(tabId, [{ action: "drag", x: 50, y: 230, toX: 350, toY: 250 }]),
          ]);
          assert.match(hover, /Profile of user 1/);
          assert.ok(
            (await fixture.evaluate(
              tabId,
              "document.getElementById('list').scrollTop",
            )) > 0,
            scroll,
          );
          assert.match(drag, /Dropped on target/);
        },
      );

      await t.test(
        "clicks that would open the file picker are refused",
        async () => {
          const tabId = await open("/upload");
          const snapshot = await snapshotOf(tabId);
          const input = ref(snapshot, "file input");
          const [direct, label, scripted, trusted] = await fixture.run([
            act(tabId, [{ action: "click", ref: input }]),
            act(tabId, [
              { action: "click", ref: ref(snapshot, "Choose a file") },
            ]),
            act(tabId, [
              { action: "click", ref: ref(snapshot, 'button "Attach"') },
            ]),
            act(tabId, [
              {
                action: "click",
                ref: ref(snapshot, 'button "Attach"'),
                trusted: true,
              },
            ]),
          ]);
          for (const text of [direct, label, scripted, trusted])
            assert.match(text, /opens the system file picker/, text);
          assert.equal(
            await fixture.evaluate(
              tabId,
              "document.getElementById('picked').textContent",
            ),
            "None",
          );
        },
      );
    } finally {
      await fixture.close();
    }
  },
);
