import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join, parse } from "node:path";

const OUTPUT_DIR = ".output";
const browsers = process.argv.slice(2);
if (!browsers.length) browsers.push("chrome");

const zips = () =>
  new Map(
    (existsSync(OUTPUT_DIR) ? readdirSync(OUTPUT_DIR) : [])
      .filter((name) => name.endsWith(".zip"))
      .map((name) => [name, statSync(join(OUTPUT_DIR, name)).mtimeMs]),
  );

const hash = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
  encoding: "utf8",
}).trim();

for (const browser of browsers) {
  const before = zips();
  execFileSync(`npx wxt zip -b ${browser}`, { stdio: "inherit", shell: true });
  for (const [name, mtimeMs] of zips()) {
    if (before.get(name) === mtimeMs) continue;
    const { name: base, ext } = parse(name);
    const target = `${base}-${hash}${ext}`;
    rmSync(join(OUTPUT_DIR, target), { force: true });
    renameSync(join(OUTPUT_DIR, name), join(OUTPUT_DIR, target));
    console.log(`Renamed ${name} -> ${target}`);
  }
}
