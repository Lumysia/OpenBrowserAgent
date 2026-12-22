import assert from "node:assert/strict";
import test from "node:test";
import {
  compareVersions,
  datedChangelog,
  fingerprint,
  libraryChanges,
  nextVersion,
  noticeableChanges,
  planRelease,
  storeSurface,
  surfaceChanges,
  type Commit,
  type Libraries,
  type Lock,
} from "../scripts/release/plan";

const commit = (subject: string, ...files: string[]): Commit => ({
  subject,
  body: "",
  files: files.length ? files : ["src/shared/types.ts"],
});

const changelog = (...notes: string[]) =>
  [
    "# Changelog",
    "",
    "## Unreleased",
    "",
    ...notes,
    "## 0.4.0 - 2026-01-01",
    "",
    "- Old.",
    "",
  ].join("\n");

const none: Libraries = { changed: false, direct: [] };

const lock = (versions: Record<string, string>, dev: string[] = []): Lock => ({
  packages: Object.fromEntries(
    Object.entries(versions).map(([name, version]) => [
      `node_modules/${name}`,
      { version, dev: dev.includes(name) },
    ]),
  ),
});

test("a bundled library bump releases a patch and names it", () => {
  const libraries = libraryChanges(
    lock({ "@earendil-works/pi-ai": "1.0.0", other: "2.0.0" }),
    lock({ "@earendil-works/pi-ai": "1.1.0", other: "2.0.0" }),
    ["@earendil-works/pi-ai", "other"],
  );
  assert.deepEqual(
    planRelease({
      current: "0.4.1",
      commits: [commit("chore(deps): bump pi-ai", "package-lock.json")],
      changelog: changelog(),
      libraries,
    }),
    {
      version: "0.4.2",
      added: [
        "- Updated pi-ai, which provides the built-in model list, from 1.0.0 to 1.1.0.",
      ],
    },
  );
});

test("development dependencies, docs, tests and CI release nothing", () => {
  const libraries = libraryChanges(
    lock({ prettier: "3.0.0", kept: "1.0.0" }, ["prettier"]),
    lock({ prettier: "3.1.0", kept: "1.0.0" }, ["prettier"]),
    ["kept"],
  );
  assert.equal(libraries.changed, false);
  assert.equal(
    planRelease({
      current: "0.4.1",
      commits: [
        commit("chore(deps-dev): bump prettier", "package-lock.json"),
        commit("docs: explain sync"),
        commit("test: cover sync"),
        commit("fix(tests): wait for the menu", "tests/menu.test.ts"),
        commit("feat(ci): cache the browser", ".github/workflows/ci.yml"),
      ],
      changelog: changelog(),
      libraries,
    }),
    null,
  );
});

test("the commit types since the last release choose the version", () => {
  const version = (current: string, ...subjects: string[]) =>
    nextVersion(
      current,
      noticeableChanges(subjects.map((item) => commit(item))),
    );
  assert.equal(version("0.4.1", "fix(sync): keep order"), "0.4.2");
  assert.equal(version("0.4.1", "perf: render less"), "0.4.2");
  assert.equal(version("0.4.1", "fix: a", "feat(tabs): b"), "0.5.0");
  assert.equal(version("0.4.1", "refactor!: drop the old store"), "0.5.0");
  assert.equal(version("1.2.3", "fix!: new format"), "2.0.0");
  assert.equal(version("1.2.3", "feat: b"), "1.3.0");
  assert.ok(compareVersions("v0.10.0", "v0.9.9") > 0);
});

test("notes written by hand release as they are", () => {
  assert.deepEqual(
    planRelease({
      current: "0.4.1",
      commits: [commit("fix(sync): keep order (#12)")],
      changelog: changelog("- Sync keeps your order.", ""),
      libraries: none,
    }),
    { version: "0.4.2", added: [] },
  );
});

test("a fix without notes is listed by its subject", () => {
  assert.deepEqual(
    planRelease({
      current: "0.4.1",
      commits: [commit("fix(sync): keep order (#12)")],
      changelog: changelog(),
      libraries: none,
    }),
    { version: "0.4.2", added: ["- Keep order"] },
  );
});

test("the dated section takes the notes and leaves Unreleased empty", () => {
  assert.equal(
    datedChangelog(changelog("- Written.", ""), "0.4.2", "2026-02-02", [
      "- Added.",
    ]),
    [
      "# Changelog",
      "",
      "## Unreleased",
      "",
      "## 0.4.2 - 2026-02-02",
      "",
      "- Written.",
      "- Added.",
      "",
      "## 0.4.0 - 2026-01-01",
      "",
      "- Old.",
      "",
    ].join("\n"),
  );
});

const manifest = {
  version: "0.4.0",
  name: "__MSG_extName__",
  description: "__MSG_extDescription__",
  permissions: ["tabs", "storage"],
  host_permissions: ["<all_urls>"],
  content_scripts: [{ matches: ["<all_urls>"], js: ["a.js"] }],
};
const messages = {
  en: {
    extName: { message: "Agent" },
    extDescription: { message: "Helps." },
  },
};

test("a new version alone changes nothing the store sees", () => {
  assert.deepEqual(
    surfaceChanges(
      storeSurface(manifest, messages),
      storeSurface(
        {
          ...manifest,
          version: "0.5.0",
          permissions: ["storage", "tabs"],
          content_scripts: [{ matches: ["<all_urls>"], js: ["b.js"] }],
        },
        messages,
      ),
    ),
    [],
  );
});

test("permissions, hosts and the listed description are store changes", () => {
  const changes = surfaceChanges(
    storeSurface(manifest, messages),
    storeSurface(
      {
        ...manifest,
        permissions: ["tabs", "downloads"],
        host_permissions: [],
      },
      { en: { ...messages.en, extDescription: { message: "Does more." } } },
    ),
  );
  assert.deepEqual(changes, [
    'permissions added: "downloads"',
    'permissions removed: "storage"',
    'host permissions removed: "<all_urls>"',
    "description added: en: Does more.",
    "description removed: en: Helps.",
  ]);
  assert.notEqual(fingerprint(changes), fingerprint(changes.slice(1)));
});
