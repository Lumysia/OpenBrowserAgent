import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  fingerprint,
  STORE_FILES,
  storeSurface,
  surfaceChanges,
  type Messages,
  type Surface,
} from "./plan.ts";
import { hold } from "./report.ts";
import {
  checkout,
  gh,
  git,
  options,
  run,
  say,
  scratch,
  tree,
} from "./shell.ts";

function builtSurface(ref: string): Surface {
  checkout(ref);
  run("npm", ["ci"], tree);
  run("npm", ["run", "build:chrome"], tree);
  const built = join(tree, ".output", "chrome-mv3");
  const read = (path: string) =>
    JSON.parse(readFileSync(join(built, path), "utf8"));
  const messages: Messages = Object.fromEntries(
    readdirSync(join(built, "_locales")).map((locale) => [
      locale,
      read(join("_locales", locale, "messages.json")),
    ]),
  );
  return storeSurface(read("manifest.json"), messages);
}

function releasedSurface(tag: string): Surface {
  const folder = join(scratch, tag);
  gh(
    "release",
    "download",
    tag,
    "--pattern",
    "*-chrome.zip",
    "--dir",
    folder,
    "--clobber",
  );
  const zip = join(folder, readdirSync(folder)[0]!);
  const read = (path: string) => JSON.parse(run("unzip", ["-p", zip, path]));
  const messages: Messages = Object.fromEntries(
    run("unzip", ["-Z1", zip, "_locales/*/messages.json"])
      .trim()
      .split("\n")
      .map((path) => [path.split("/")[1]!, read(path)]),
  );
  return storeSurface(read("manifest.json"), messages);
}

export function checkStore(base: string, ref: string) {
  const changes = surfaceChanges(releasedSurface(base), builtSurface(ref));
  const raw = git(
    "diff",
    "--raw",
    "--no-renames",
    "--abbrev=40",
    base,
    ref,
    "--",
    ...STORE_FILES,
  )
    .split("\n")
    .filter(Boolean);
  if (!changes.length && !raw.length)
    return say(`Permissions and store texts are the same as in ${base}.`);
  const id = fingerprint([...changes, ...raw]);
  if (id === options["store-done"])
    return say(`Store changes ${id} are marked as done.`);
  const files = raw.map((line) => line.split("\t")[1]!);
  hold(
    [
      `The next release is held, because the store dashboard may need changes first. Changed since ${base}:`,
      "",
      ...[...changes, ...files].slice(0, 40).map((line) => `- ${line}`),
      "",
      `After updating the dashboard, release with \`npm run release -- --store-done ${id}\`.`,
    ].join("\n"),
  );
}
