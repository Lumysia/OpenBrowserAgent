import assert from "node:assert/strict";
import test from "node:test";
import { fillForm } from "../src/shared/builtin-skill-texts/fill-form";
import { tidyTabs } from "../src/shared/builtin-skill-texts/tidy-tabs";

test("Fill a form keeps its rules about data, consent boxes and submitting", () => {
  assert.match(fillForm.body, /Never invent personal data/);
  assert.match(
    fillForm.body,
    /consent, marketing and newsletter boxes unticked/,
  );
  assert.match(fillForm.body, /filling is not permission to submit/);
  assert.match(fillForm.body, /ask once with `ask`/);
});

test("Tidy tabs keeps its rules about what to leave alone and confirming closes", () => {
  assert.match(
    tidyTabs.body,
    /Leave alone the active tab, pinned or playing tabs/,
  );
  assert.match(tidyTabs.body, /never close them on a guess/);
  assert.match(tidyTabs.body, /Closing cannot be undone/);
  assert.match(tidyTabs.body, /ask \(`ask`\) before closing anything/);
});
