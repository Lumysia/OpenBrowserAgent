import assert from "node:assert/strict";
import { test } from "node:test";
import { releaseCdp, withCdp } from "../src/background/cdp";
import { cdpFixture } from "./cdp-fixture";

function gate() {
  let open = () => {};
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { open, opened };
}

test("releasing a hold while another call uses the session waits for that call", async () => {
  const cdp = cdpFixture();
  await withCdp({ tabId: 501 }, async () => undefined, undefined, "picker");
  const capture = gate();
  const shot = withCdp({ tabId: 501 }, async (send) => {
    await capture.opened;
    return send("Page.captureScreenshot");
  });
  await new Promise((resolve) => setTimeout(resolve));
  assert.equal(await releaseCdp({ tabId: 501 }, "picker"), true);
  assert.equal(cdp.detaches.length, 0);
  capture.open();
  assert.equal((await shot).data, "AA==");
  assert.equal(cdp.attaches.length, 1);
  assert.equal(cdp.detaches.length, 1);
  assert.equal(cdp.attached.size, 0);
});

test("overlapping calls on one tab share one attachment", async () => {
  const cdp = cdpFixture();
  const first = gate();
  const one = withCdp({ tabId: 501 }, async (send) => {
    await first.opened;
    return send("Page.captureScreenshot");
  });
  const two = withCdp({ tabId: 501 }, (send) => send("Page.getLayoutMetrics"));
  await two;
  assert.equal(cdp.detaches.length, 0);
  first.open();
  await one;
  assert.equal(cdp.attaches.length, 1);
  assert.equal(cdp.detaches.length, 1);
});

test("a session the browser dropped is attached again on the next call", async () => {
  const cdp = cdpFixture();
  await withCdp({ tabId: 501 }, async () => undefined, undefined, "emulation");
  cdp.drop({ tabId: 501 });
  await withCdp({ tabId: 501 }, (send) => send("Page.getLayoutMetrics"));
  assert.equal(cdp.attaches.length, 2);
  assert.equal(cdp.attached.size, 0);
});
