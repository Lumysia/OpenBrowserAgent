import assert from "node:assert/strict";
import { test } from "node:test";
import {
  pageOutcomeLines,
  type PageOutcome,
  inertLine,
  stepReportLines,
} from "../src/background/tools/act-report";

const outcome = (change: Partial<PageOutcome>): PageOutcome => ({
  newPage: false,
  loading: false,
  urlChanged: false,
  title: "Home",
  url: "https://ha.test/config/integrations",
  changes: [],
  otherwiseReported: false,
  ...change,
});

test("a new page is reported as one, never as no visible change", () => {
  assert.deepEqual(
    pageOutcomeLines(outcome({ newPage: true, urlChanged: true })),
    [
      "New page: Home | https://ha.test/config/integrations. Refs from before are gone.",
    ],
  );
  const loading = pageOutcomeLines(
    outcome({ newPage: true, loading: true, urlChanged: true }),
  );
  assert.deepEqual(loading, [
    "New page still loading: https://ha.test/config/integrations. Refs from before are gone.",
  ]);
  const pending = pageOutcomeLines(
    outcome({ loading: true, pendingUrl: "https://ha.test/auth/authorize" }),
  );
  assert.deepEqual(pending, [
    "Navigating to https://ha.test/auth/authorize, still loading. Refs from before will be gone.",
  ]);
  for (const lines of [loading, pending])
    assert.ok(!lines.join("\n").includes("No visible change"));
});

test("a route change says the URL changed and whether the viewport did", () => {
  assert.deepEqual(
    pageOutcomeLines(
      outcome({
        urlChanged: true,
        changes: ["New text:", "- heading: Integrations"],
      }),
    ),
    [
      "Same page, new URL: Home | https://ha.test/config/integrations. Refs still work.",
      "New text:",
      "- heading: Integrations",
    ],
  );
  const quiet = pageOutcomeLines(outcome({ urlChanged: true, loading: true }));
  assert.equal(
    quiet[1],
    "Nothing in the viewport changed yet; the page is still loading.",
  );
  assert.ok(!quiet.join("\n").includes("No visible change"));
});

test("without navigation, no change is said only when nothing else answers", () => {
  assert.deepEqual(pageOutcomeLines(outcome({})), [
    "No visible change in the viewport, and no navigation.",
  ]);
  assert.deepEqual(pageOutcomeLines(outcome({ otherwiseReported: true })), []);
  assert.deepEqual(
    pageOutcomeLines(outcome({ changes: ['Gone: button "Save"'] })),
    ['Gone: button "Save"'],
  );
});

test("several steps are reported one by one, and a step that changed nothing says so", () => {
  const step = (
    index: number,
    action: string,
    lines: string[],
    mutated = false,
  ) => ({
    index,
    label: `${action} e${index}`,
    action,
    trusted: false,
    lines,
    mutated,
  });
  const reports = [
    step(0, "hover", ["New text:", "- text: Tracking 1"], true),
    step(1, "click", []),
    step(2, "type", []),
    step(3, "click", [], true),
  ];
  assert.deepEqual(stepReportLines(reports, { quiet: true, canTrust: true }), [
    "After step 1 (hover e0):",
    "New text:",
    "- text: Tracking 1",
    "Step 2 (click e1) had no effect: nothing on the page changed. It used scripted input, which some pages ignore; trusted: true sends real input.",
  ]);
  assert.deepEqual(stepReportLines(reports, { quiet: false, canTrust: true }), [
    "After step 1 (hover e0):",
    "New text:",
    "- text: Tracking 1",
  ]);
  assert.match(
    inertLine({ ...step(0, "press", []), trusted: true }, true) || "",
    /^Step 1 \(press e0\) had no effect: nothing on the page changed\.$/,
  );
});
