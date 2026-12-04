import { isRecord } from "../values";
import { sameJson } from "./codec";

type Keyed = Record<string, unknown>;

type Side = "mine" | "theirs";

export function mergeChanges<T>(base: unknown, preferred: T, other: T): T {
  return mergeValues(base, preferred, other) as T;
}

function mergeValues(base: unknown, preferred: unknown, other: unknown) {
  if (sameJson(other, base)) return preferred;
  if (sameJson(preferred, base)) return other;
  if (isRecord(preferred) && isRecord(other)) {
    const original = isRecord(base) ? base : {};
    const result: Keyed = {};
    for (const key of new Set([
      ...Object.keys(preferred),
      ...Object.keys(other),
    ])) {
      const value = mergeValues(original[key], preferred[key], other[key]);
      if (value !== undefined) result[key] = value;
    }
    return result;
  }
  if (
    isList(preferred) &&
    isList(other) &&
    (base === undefined || isList(base))
  )
    return mergeList(base ?? [], preferred, other);
  return preferred;
}

function mergeList(base: Keyed[], preferred: Keyed[], other: Keyed[]) {
  const originals = new Map(base.map((item) => [item.id, item]));
  const preferreds = new Map(preferred.map((item) => [item.id, item]));
  const others = new Map(other.map((item) => [item.id, item]));
  const order = (list: Keyed[]) =>
    list
      .map((item) => item.id)
      .filter(
        (id) => originals.has(id) && preferreds.has(id) && others.has(id),
      );
  const otherReordered =
    sameJson(order(preferred), order(base)) &&
    !sameJson(order(other), order(base));
  const result: unknown[] = [];
  const placed = new Set<unknown>();
  for (const item of otherReordered
    ? [...other, ...preferred]
    : [...preferred, ...other]) {
    if (placed.has(item.id)) continue;
    placed.add(item.id);
    const original = originals.get(item.id);
    const mine = preferreds.get(item.id);
    const theirs = others.get(item.id);
    if (mine && theirs) result.push(mergeValues(original, mine, theirs));
    else if (!original || !sameJson(item, original)) result.push(item);
  }
  return result;
}

const isList = (value: unknown): value is Keyed[] =>
  Array.isArray(value) &&
  value.every((item) => isRecord(item) && typeof item.id === "string");

function mergeKeyed<T extends Keyed>(
  key: (entry: T) => string,
  base: T[] | undefined,
  mine: T[],
  theirs: T[],
  newer: Side,
  onLoser?: (loser: T, winner: T) => void,
  same: (left: T, right: T) => boolean = sameJson,
) {
  const baseMap = new Map(base?.map((entry) => [key(entry), entry]));
  const mineMap = new Map(mine.map((entry) => [key(entry), entry]));
  const theirsMap = new Map(theirs.map((entry) => [key(entry), entry]));
  const result = new Map<string, T>();
  for (const id of new Set([...mineMap.keys(), ...theirsMap.keys()])) {
    const original = baseMap.get(id);
    const mineEntry = mineMap.get(id);
    const theirsEntry = theirsMap.get(id);
    const mineChanged = !original || !mineEntry || !same(mineEntry, original);
    const theirsChanged =
      !original || !theirsEntry || !same(theirsEntry, original);
    if (!mineEntry || !theirsEntry) {
      const present = (mineEntry ?? theirsEntry)!;
      if (original && same(present, original)) continue;
      result.set(id, present);
      continue;
    }
    const [newerEntry, olderEntry] =
      newer === "mine" ? [mineEntry, theirsEntry] : [theirsEntry, mineEntry];
    if (same(mineEntry, theirsEntry)) result.set(id, newerEntry);
    else if (!theirsChanged) result.set(id, mineEntry);
    else if (!mineChanged) result.set(id, theirsEntry);
    else {
      result.set(id, newerEntry);
      onLoser?.(olderEntry, newerEntry);
    }
  }
  return result;
}

function orderMerged<T extends Keyed>(
  key: (entry: T) => string,
  merged: Map<string, T>,
  primary: T[],
  secondary: T[],
  time: (entry: T) => number,
) {
  const ordered: T[] = [];
  for (const entry of primary) {
    const value = merged.get(key(entry));
    if (value) ordered.push(value);
  }
  const placed = new Set(ordered.map(key));
  for (const id of [...secondary.map(key), ...merged.keys()]) {
    const value = merged.get(id);
    if (!value || placed.has(id)) continue;
    let index = ordered.length;
    while (index > 0 && time(ordered[index - 1]) > time(value)) index--;
    ordered.splice(index, 0, value);
    placed.add(id);
  }
  return ordered;
}

type ChatBody = {
  messages: Keyed[];
  sources?: Keyed[];
  imageGenerationJobs?: Keyed[];
};

const byId = (entry: Keyed) => String(entry.id);
const createdAt = (entry: Keyed) =>
  typeof entry.createdAt === "number" ? entry.createdAt : 0;

export function mergeChatBodies(
  base: ChatBody | undefined,
  mine: ChatBody,
  theirs: ChatBody,
  newer: Side,
): ChatBody {
  const field = (name: keyof ChatBody) => {
    const mineList = mine[name] ?? [];
    const theirsList = theirs[name] ?? [];
    const merged = mergeKeyed(byId, base?.[name], mineList, theirsList, newer);
    const [primary, secondary] =
      newer === "mine" ? [mineList, theirsList] : [theirsList, mineList];
    return orderMerged(byId, merged, primary, secondary, createdAt);
  };
  const sources = field("sources");
  const imageGenerationJobs = field("imageGenerationJobs");
  return {
    messages: field("messages"),
    ...(sources.length ? { sources } : {}),
    ...(imageGenerationJobs.length ? { imageGenerationJobs } : {}),
  };
}

type FileEntry = Keyed & { path: string };

export function mergeFiles<T extends FileEntry>(
  base: T[] | undefined,
  mine: T[],
  theirs: T[],
  newer: Side,
  conflictLabel: string,
): T[] {
  const copies: T[] = [];
  const merged = mergeKeyed(
    (entry: T) => entry.path,
    base,
    mine,
    theirs,
    newer,
    (loser) => copies.push(loser),
    sameFile,
  );
  const [primary, secondary] =
    newer === "mine" ? [mine, theirs] : [theirs, mine];
  const ordered = orderMerged(
    (entry: T) => entry.path,
    merged,
    primary,
    secondary,
    () => 0,
  );
  const taken = new Set(ordered.map((entry) => entry.path));
  for (const copy of copies) {
    const path = conflictCopyPath(copy.path, conflictLabel, taken);
    taken.add(path);
    ordered.push({ ...copy, path });
  }
  return ordered;
}

export function defaultsBase<T extends FileEntry>(
  defaults: T[],
  mine: T[],
  theirs: T[],
) {
  const time = (entry: FileEntry) =>
    typeof entry.updatedAt === "number" ? entry.updatedAt : 0;
  return defaults.filter((file) => {
    const mineFile = mine.find((entry) => entry.path === file.path);
    const theirsFile = theirs.find((entry) => entry.path === file.path);
    if (!mineFile || !theirsFile) return true;
    const mineDefault = sameFile(mineFile, file);
    if (mineDefault === sameFile(theirsFile, file)) return true;
    const [reset, other] = mineDefault
      ? [mineFile, theirsFile]
      : [theirsFile, mineFile];
    return time(reset) <= time(other);
  });
}

const sameFile = (left: FileEntry, right: FileEntry) =>
  sameJson({ ...left, updatedAt: 0 }, { ...right, updatedAt: 0 });

function conflictCopyPath(
  path: string,
  label: string,
  taken: ReadonlySet<string>,
) {
  const slash = path.lastIndexOf("/") + 1;
  const name = path.slice(slash);
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : "";
  for (let attempt = 1; ; attempt++) {
    const suffix = attempt === 1 ? label : `${label}-${attempt}`;
    const candidate = `${path.slice(0, slash)}${stem}.conflict-${suffix}${extension}`;
    if (!taken.has(candidate)) return candidate;
  }
}
