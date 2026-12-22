import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import {
  compareVersions,
  datedChangelog,
  libraryChanges,
  planRelease,
  releaseSection,
  STABLE,
  type Commit,
} from "./release/plan.ts";
import { dealtWith, Held, hold, raise, resolve } from "./release/report.ts";
import {
  checkout,
  dryRun,
  gh,
  ghJson,
  git,
  inTree,
  push,
  run,
  say,
  scratch,
  show,
  tree,
  versionAt,
} from "./release/shell.ts";
import { checkStore } from "./release/store.ts";

const BRANCH = "chore/release";
const CHECKS = ["Test and build", "Browser tests"];
const SUBMIT_STEP = "Submit to the Chrome Web Store";

let step = "starting";

type Run = {
  databaseId: number;
  status: string;
  conclusion: string;
  url: string;
  createdAt: string;
};
type Pull = {
  number: number;
  url: string;
  headRefOid: string;
  isCrossRepository: boolean;
};
type CheckRun = {
  name: string;
  status: string;
  conclusion: string;
  details_url: string;
};

async function until<T>(
  what: string,
  minutes: number,
  read: () => T | undefined | Promise<T | undefined>,
): Promise<T> {
  const deadline = Date.now() + minutes * 60_000;
  for (;;) {
    const value = await read();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}`);
    await sleep(20_000);
  }
}

function lastRelease(): string {
  return git("ls-remote", "--tags", "--refs", "origin", "v*")
    .split("\n")
    .map((line) => line.split("refs/tags/")[1]!)
    .filter((tag) => STABLE.test(tag))
    .sort(compareVersions)
    .at(-1)!;
}

const tagged = (tag: string) =>
  !!git("ls-remote", "--tags", "origin", `refs/tags/${tag}`);

const releaseRun = (tag: string) =>
  ghJson<Run[]>(
    "run",
    "list",
    "--workflow",
    "release.yml",
    "--branch",
    tag,
    "--limit",
    "5",
    "--json",
    "databaseId,status,conclusion,url,createdAt",
  ).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

async function releaseOutcome(tag: string) {
  await until(`the release run of ${tag} to start`, 5, () => releaseRun(tag));
  const finished = await until(`the release run of ${tag}`, 45, () => {
    const latest = releaseRun(tag);
    return latest?.status === "completed" ? latest : undefined;
  });
  const steps = ghJson<{
    jobs: { steps: { name: string; conclusion: string }[] }[];
  }>("run", "view", String(finished.databaseId), "--json", "jobs").jobs.flatMap(
    (job) => job.steps,
  );
  const failed = steps.find((item) => item.conclusion === "failure");
  const submitted = steps.find((item) => item.name === SUBMIT_STEP);
  const problem =
    finished.conclusion !== "success"
      ? `failed${failed ? ` at "${failed.name}"` : ""}`
      : submitted?.conclusion !== "success"
        ? "did not submit the package to the store"
        : null;
  return { url: finished.url, problem };
}

const failure = (tag: string, problem: string, url: string) =>
  `The release run of ${tag} ${problem}: ${url}\nNothing newer goes out until that run passes, or this issue is closed because it was dealt with.`;

async function checkLastRelease(tag: string) {
  const { url, problem } = await releaseOutcome(tag);
  if (!problem) return;
  if (dealtWith(url)) return;
  hold(failure(tag, problem, url));
}

function commitsSince(base: string, head: string): Commit[] {
  return git("log", "--first-parent", "--format=%H", `${base}..${head}`)
    .split("\n")
    .filter(Boolean)
    .map((sha) => ({
      subject: git("log", "-1", "--format=%s", sha),
      body: git("log", "-1", "--format=%b", sha),
      files: git("diff", "--name-only", `${sha}^`, sha).split("\n"),
    }));
}

function planAt(base: string, head: string) {
  const { dependencies } = JSON.parse(show(head, "package.json"));
  return planRelease({
    current: versionAt(head),
    commits: commitsSince(base, head),
    changelog: show(head, "CHANGELOG.md"),
    libraries: libraryChanges(
      JSON.parse(show(base, "package-lock.json")),
      JSON.parse(show(head, "package-lock.json")),
      Object.keys(dependencies),
    ),
  });
}

function bumpPull(
  base: string,
  main: string,
  { version, added }: { version: string; added: string[] },
) {
  const title = `chore(release): ${version}`;
  checkout(main);
  run("npm", ["version", version, "--no-git-tag-version"], tree);
  const changelog = join(tree, "CHANGELOG.md");
  writeFileSync(
    changelog,
    datedChangelog(
      readFileSync(changelog, "utf8"),
      version,
      new Date().toISOString().slice(0, 10),
      added,
    ),
  );
  run("npx", ["prettier", "--write", "CHANGELOG.md"], tree);
  inTree("commit", "--quiet", "--all", "--message", title);
  const open = () =>
    ghJson<Pull[]>(
      "pr",
      "list",
      "--head",
      BRANCH,
      "--state",
      "open",
      "--json",
      "number,url,headRefOid,isCrossRepository",
    ).find((pull) => !pull.isCrossRepository);
  const existing = open();
  const same = (ref: string) =>
    git("rev-parse", `${ref}^`, `${ref}^{tree}`) ===
    `${main}\n${inTree("rev-parse", "HEAD^{tree}")}`;
  const reuse = !!existing && same(existing.headRefOid);
  const head = reuse ? existing.headRefOid : inTree("rev-parse", "HEAD");
  if (!reuse) push("--force", `HEAD:refs/heads/${BRANCH}`);
  if (existing) gh("pr", "edit", String(existing.number), "--title", title);
  const url =
    existing?.url ??
    gh(
      "pr",
      "create",
      "--base",
      "main",
      "--head",
      BRANCH,
      "--title",
      title,
      "--body",
      `Version bump and dated changelog section for what merged since ${base}.`,
    );
  say(`Release PR: ${url}`);
  return { number: Number(url.split("/").at(-1)), url, head };
}

async function checksOn(main: string, head: string) {
  let rerun = false;
  return until("the release PR's checks", 60, async () => {
    git("fetch", "--quiet", "origin");
    if (git("rev-parse", "origin/main") !== main) return "moved";
    const runs = ghJson<{ check_runs: CheckRun[] }>(
      "api",
      `repos/{owner}/{repo}/commits/${head}/check-runs?per_page=100`,
    ).check_runs.filter((check) => CHECKS.includes(check.name));
    const waiting =
      !CHECKS.every((name) => runs.some((check) => check.name === name)) ||
      runs.some((check) => check.status !== "completed");
    if (waiting) return undefined;
    const bad = runs.filter((check) => check.conclusion !== "success");
    if (!bad.length) return "passed";
    if (rerun) return "failed";
    rerun = true;
    const ids = bad.map((check) => /runs\/(\d+)/.exec(check.details_url)![1]!);
    for (const id of new Set(ids)) gh("run", "rerun", id, "--failed");
    say("A check failed, running the failed jobs once more.");
    await sleep(60_000);
    return undefined;
  });
}

function merge(number: number, head: string, main: string, version: string) {
  try {
    gh(
      "pr",
      "merge",
      String(number),
      "--squash",
      "--match-head-commit",
      head,
      "--subject",
      `chore(release): ${version} (#${number})`,
      "--body",
      "",
    );
  } catch (error) {
    git("fetch", "--quiet", "origin");
    if (git("rev-parse", "origin/main") !== main) return null;
    throw error;
  }
  const { mergeCommit } = ghJson<{ mergeCommit: { oid: string } }>(
    "pr",
    "view",
    String(number),
    "--json",
    "mergeCommit",
  );
  git("fetch", "--quiet", "origin");
  if (git("ls-remote", "--heads", "origin", BRANCH)) push("--delete", BRANCH);
  return mergeCommit.oid;
}

async function publish(sha: string, version: string) {
  const tag = `v${version}`;
  step = `releasing ${tag}`;
  push(`${sha}:refs/tags/${tag}`);
  say(`Tagged ${tag} on ${sha}.`);
  const { url, problem } = await releaseOutcome(tag);
  if (problem) return hold(failure(tag, problem, url));
  const done = `${tag} is released and submitted to the Chrome Web Store for review, which is not live yet: ${url}`;
  resolve(done);
  say(done);
}

function bumpCommit(version: string): string {
  const commits = git(
    "log",
    "--first-parent",
    "--format=%H",
    "origin/main",
    "--",
    "package.json",
  ).split("\n");
  const older = commits.findIndex((sha) => versionAt(sha) !== version);
  return commits[older - 1]!;
}

async function release() {
  step = "reading the repository";
  git("worktree", "prune");
  git("fetch", "--quiet", "--tags", "origin");
  const base = lastRelease();
  step = `checking the release of ${base}`;
  await checkLastRelease(base);

  const current = versionAt("origin/main");
  if (current !== base.slice(1)) {
    if (
      !STABLE.test(current) ||
      compareVersions(current, base) < 0 ||
      tagged(`v${current}`)
    )
      return hold(
        `package.json is at ${current} while the last release is ${base}, so the next release has to be done by hand.`,
      );
    const sha = bumpCommit(current);
    say(`${current} is merged but not tagged.`);
    step = "comparing with the store";
    checkStore(base, sha);
    if (dryRun) return say(`Would tag v${current} on ${sha}.`);
    return publish(sha, current);
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    step = "planning";
    git("fetch", "--quiet", "origin");
    const main = git("rev-parse", "origin/main");
    const plan = planAt(base, main);
    if (!plan) return say(`Nothing to release since ${base}.`);
    step = "comparing with the store";
    checkStore(base, main);
    if (dryRun)
      return say(
        `Would release v${plan.version} (last release ${base}) with these notes:\n${releaseSection(show(main, "CHANGELOG.md"), plan.added)}`,
      );
    step = "opening the release PR";
    const { number, url, head } = bumpPull(base, main, plan);
    step = "waiting for the release PR's checks";
    const result = await checksOn(main, head);
    if (result === "moved") continue;
    if (result === "failed")
      return hold(`A required check failed twice on the release PR: ${url}`);
    step = "merging the release PR";
    const sha = merge(number, head, main, plan.version);
    if (!sha) continue;
    if (git("rev-parse", `${sha}^`) !== main) checkStore(base, sha);
    return publish(sha, plan.version);
  }
  hold("The release PR was never merged, because main kept moving.");
}

try {
  await release();
} catch (error) {
  process.exitCode = 1;
  if (!(error instanceof Held)) {
    console.error(error);
    if (!dryRun)
      raise(
        `The release script stopped while ${step}. The next run picks up from there.`,
      );
  }
} finally {
  if (existsSync(tree)) git("worktree", "remove", "--force", tree);
  rmSync(scratch, { recursive: true, force: true });
}
