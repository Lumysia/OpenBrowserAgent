import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

export const ROOT = fileURLToPath(new URL("../..", import.meta.url));

export const { values: options } = parseArgs({
  options: {
    "dry-run": { type: "boolean" },
    "store-done": { type: "string" },
  },
});
export const dryRun = !!options["dry-run"];

export const scratch = mkdtempSync(join(tmpdir(), "oba-release-"));
export const tree = join(scratch, "tree");

export function run(command: string, args: string[], cwd = ROOT): string {
  return execFileSync(command, args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 64 << 20,
    stdio: ["ignore", "pipe", "pipe"],
  });
}
export const git = (...args: string[]) => run("git", args).trim();
process.env.GH_REPO ??= git("remote", "get-url", "origin");
export const inTree = (...args: string[]) => run("git", args, tree).trim();
export const gh = (...args: string[]) => run("gh", args).trim();
export const ghJson = <T>(...args: string[]) => JSON.parse(gh(...args)) as T;
export const say = (text: string) => console.log(text);
export const show = (ref: string, path: string) =>
  run("git", ["show", `${ref}:${path}`]);
export const versionAt = (ref: string): string =>
  JSON.parse(show(ref, "package.json")).version;

export function push(...args: string[]) {
  run(
    "git",
    [
      "-c",
      "credential.helper=",
      "-c",
      "credential.helper=!gh auth git-credential",
      "push",
      "--quiet",
      "origin",
      ...args,
    ],
    existsSync(tree) ? tree : ROOT,
  );
}

export function checkout(ref: string) {
  if (existsSync(tree))
    inTree("checkout", "--quiet", "--force", "--detach", ref);
  else git("worktree", "add", "--quiet", "--detach", tree, ref);
}
