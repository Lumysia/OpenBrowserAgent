import { createHash } from "node:crypto";

export type Commit = { subject: string; body: string; files: string[] };
export type Change = { type: string; breaking: boolean; description: string };

export type Lock = {
  packages: Record<
    string,
    { version?: string; dev?: boolean; devOptional?: boolean }
  >;
};
export type Libraries = {
  changed: boolean;
  direct: { name: string; from?: string; to: string }[];
};

export type Manifest = Record<string, unknown>;
export type Messages = Record<string, Record<string, { message: string }>>;
export type Surface = Record<string, string[]>;

export const STABLE = /^v?(\d+)\.(\d+)\.(\d+)$/;

export const STORE_FILES = [
  "store/listing",
  "store/privacy-practices.txt",
  "store/screenshots",
  "store/graphics",
];

const PRODUCT_PATH = /^(src|entrypoints|public)\/|^wxt\.config\.ts$/;
const NOTICEABLE = new Set(["feat", "fix", "perf", "revert"]);
const MODEL_LIST = "@earendil-works/pi-ai";

export function compareVersions(a: string, b: string): number {
  const left = STABLE.exec(a)!.slice(1).map(Number);
  const right = STABLE.exec(b)!.slice(1).map(Number);
  for (let i = 0; i < 3; i++)
    if (left[i] !== right[i]) return left[i]! - right[i]!;
  return 0;
}

export function noticeableChanges(commits: Commit[]): Change[] {
  return commits.flatMap(({ subject, body, files }) => {
    const match = /^(\w+)(?:\([^)]*\))?(!)?:\s*(.+)$/.exec(subject);
    if (!match || !files.some((file) => PRODUCT_PATH.test(file))) return [];
    const type = match[1]!;
    const breaking = !!match[2] || /^BREAKING[ -]CHANGE:/m.test(body);
    if (!breaking && !NOTICEABLE.has(type)) return [];
    const description = match[3]!.replace(/\s*\(#\d+\)$/, "");
    return [{ type, breaking, description }];
  });
}

export function nextVersion(current: string, changes: Change[]): string {
  const [major, minor, patch] = STABLE.exec(current)!.slice(1).map(Number) as [
    number,
    number,
    number,
  ];
  const breaking = changes.some((change) => change.breaking);
  if (breaking && major > 0) return `${major + 1}.0.0`;
  if (breaking || changes.some((change) => change.type === "feat"))
    return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

export function libraryChanges(
  before: Lock,
  after: Lock,
  direct: string[],
): Libraries {
  const shipped = (lock: Lock) =>
    Object.entries(lock.packages)
      .filter(
        ([path, entry]) =>
          path.startsWith("node_modules/") && !entry.dev && !entry.devOptional,
      )
      .map(([path, entry]) => `${path}@${entry.version}`)
      .sort()
      .join("\n");
  const version = (lock: Lock, name: string) =>
    lock.packages[`node_modules/${name}`]?.version;
  return {
    changed: shipped(before) !== shipped(after),
    direct: direct.flatMap((name) => {
      const from = version(before, name);
      const to = version(after, name);
      return to && from !== to ? [{ name, from, to }] : [];
    }),
  };
}

function libraryNote({ changed, direct }: Libraries): string | null {
  if (!changed) return null;
  if (!direct.length) return "- Updated bundled libraries.";
  const models = direct.find(({ name }) => name === MODEL_LIST);
  if (models?.from) {
    const others =
      direct.length > 1 ? ", along with other bundled libraries" : "";
    return `- Updated pi-ai, which provides the built-in model list, from ${models.from} to ${models.to}${others}.`;
  }
  const list = direct
    .map(({ name, from, to }) =>
      from ? `${name} ${from} → ${to}` : `${name} ${to}`,
    )
    .join(", ");
  return `- Updated bundled libraries: ${list}.`;
}

function splitChangelog(changelog: string) {
  const heading = "## Unreleased\n";
  const start = changelog.indexOf(heading);
  if (start < 0) throw new Error("CHANGELOG.md has no Unreleased heading");
  const after = changelog.slice(start + heading.length);
  const next = after.search(/^## /m);
  return {
    head: changelog.slice(0, start),
    notes: after.slice(0, next < 0 ? undefined : next).trim(),
    rest: next < 0 ? "" : after.slice(next),
  };
}

export function planRelease({
  current,
  commits,
  changelog,
  libraries,
}: {
  current: string;
  commits: Commit[];
  changelog: string;
  libraries: Libraries;
}): { version: string; added: string[] } | null {
  const changes = noticeableChanges(commits);
  const { notes } = splitChangelog(changelog);
  if (!notes && !libraries.changed && !changes.length) return null;
  const added = notes
    ? []
    : changes.map(
        ({ description }) =>
          `- ${description[0]!.toUpperCase()}${description.slice(1)}`,
      );
  const library = libraryNote(libraries);
  if (library) added.push(library);
  return { version: nextVersion(current, changes), added };
}

export function releaseSection(changelog: string, added: string[]): string {
  return [splitChangelog(changelog).notes, ...added].filter(Boolean).join("\n");
}

export function datedChangelog(
  changelog: string,
  version: string,
  date: string,
  added: string[],
): string {
  const { head, rest } = splitChangelog(changelog);
  const section = releaseSection(changelog, added);
  return `${head}## Unreleased\n\n## ${version} - ${date}\n\n${section}\n\n${rest}`;
}

export function storeSurface(manifest: Manifest, messages: Messages): Surface {
  const list = (value: unknown): string[] =>
    Array.isArray(value) ? value.map((item) => JSON.stringify(item)) : [];
  const matches = (value: unknown) =>
    (Array.isArray(value) ? value : []).flatMap((item) =>
      list((item as { matches?: unknown }).matches),
    );
  const entries = (value: unknown) =>
    Object.entries((value ?? {}) as object).map(
      ([key, item]) => `${key}: ${JSON.stringify(item)}`,
    );
  const text = (value: unknown) => {
    const key = /^__MSG_(\w+)__$/.exec(String(value ?? ""))?.[1];
    if (!key) return [String(value ?? "")];
    return Object.entries(messages).map(
      ([locale, strings]) => `${locale}: ${strings[key]?.message ?? ""}`,
    );
  };
  const surface: Surface = {
    permissions: list(manifest.permissions),
    "optional permissions": list(manifest.optional_permissions),
    "host permissions": list(manifest.host_permissions),
    "optional host permissions": list(manifest.optional_host_permissions),
    "content script sites": matches(manifest.content_scripts),
    "web accessible sites": matches(manifest.web_accessible_resources),
    "external connections": entries(manifest.externally_connectable),
    "content security policy": entries(manifest.content_security_policy),
    "page overrides": entries(manifest.chrome_url_overrides),
    "settings overrides": entries(manifest.chrome_settings_overrides),
    name: text(manifest.name),
    description: text(manifest.description),
  };
  for (const key of Object.keys(surface))
    surface[key] = [...new Set(surface[key])].sort();
  return surface;
}

export function surfaceChanges(before: Surface, after: Surface): string[] {
  return Object.keys(after).flatMap((key) => {
    const added = after[key]!.filter((item) => !before[key]?.includes(item));
    const removed = (before[key] ?? []).filter(
      (item) => !after[key]!.includes(item),
    );
    return [
      ...(added.length ? [`${key} added: ${added.join(", ")}`] : []),
      ...(removed.length ? [`${key} removed: ${removed.join(", ")}`] : []),
    ];
  });
}

export function fingerprint(parts: string[]): string {
  return createHash("sha256")
    .update(JSON.stringify(parts))
    .digest("hex")
    .slice(0, 12);
}
