import type { SyncGroup } from "../storage-keys";
import type { SyncEnv } from "./env";

export type LocalEntry = { data: unknown; body?: unknown };

type NeedsBody = (id: string) => boolean;

export type Change = { id: string; entry: LocalEntry | null };

type Commit = (
  items: Record<string, unknown>,
  written: Set<string>,
) => Promise<void>;

type WriteStep = <T>(run: () => Promise<T>) => Promise<T>;

type Verify = (id: string, current: LocalEntry | undefined) => Promise<boolean>;

type WriteHooks = {
  verify: Verify;
  commit?: Commit;
  step?: WriteStep;
};

type KeyEntries = {
  entries: Map<string, LocalEntry>;
  complete: boolean;
};

export type Collection = {
  name: string;
  groups: readonly SyncGroup[];
  largeContent?: true;
  encrypted?: true;
  atomic?: true;
  partOf?: string;
  keys: string[];
  body?: "json" | "bytes";
  lazy?: boolean;
  ordered?: boolean;
  read(env: SyncEnv, needsBody: NeedsBody): Promise<Map<string, LocalEntry>>;
  entriesOf(key: string, value: unknown): KeyEntries;
  defaultData?(id: string): unknown;
  write(
    env: SyncEnv,
    changes: Change[],
    hooks: WriteHooks,
  ): Promise<Set<string>>;
  hold?(id: string, env: SyncEnv): boolean;
  mergeBodies?(
    base: unknown,
    mine: unknown,
    theirs: unknown,
    newer: "mine" | "theirs",
    conflictLabel: string,
  ): unknown;
  finalizeData?(data: unknown, body: unknown): unknown;
};

export function writeHooks(env: SyncEnv, hooks: WriteHooks) {
  return {
    verify: hooks.verify,
    commit: hooks.commit ?? ((items) => env.local.set(items)),
    step: hooks.step ?? ((run) => run()),
  } satisfies Required<WriteHooks>;
}

export const ORDER_ID = "~order";

export const isOrderId = (id: string) => id === ORDER_ID;

export function ownsKey(collection: Collection, key: string) {
  return collection.keys.some((owned) =>
    owned.endsWith("/") ? key.startsWith(owned) : key === owned,
  );
}

export function idOfKey(collection: Collection, key: string) {
  const prefix = collection.keys.find(
    (owned) => owned.endsWith("/") && key.startsWith(owned),
  );
  return prefix ? key.slice(prefix.length) : undefined;
}

export function listEntries<T extends Record<string, unknown>>(
  items: T[],
  idField: string,
  split: (item: T) => LocalEntry,
  ordered: boolean,
) {
  const entries = new Map<string, LocalEntry>();
  for (const item of items) {
    const id = item[idField];
    if (typeof id === "string" && id) entries.set(id, split(item));
  }
  if (ordered && entries.size)
    entries.set(ORDER_ID, { data: [...entries.keys()] });
  return entries;
}

export function orderItems<T>(
  items: Map<string, T>,
  order: unknown,
  createdAt: (item: T) => number,
) {
  const listed = Array.isArray(order)
    ? order.filter((id): id is string => typeof id === "string")
    : [];
  const result: T[] = [];
  const placed = new Set<string>();
  for (const id of listed) {
    const item = items.get(id);
    if (item && !placed.has(id)) {
      result.push(item);
      placed.add(id);
    }
  }
  const rest = [...items].filter(([id]) => !placed.has(id));
  rest.sort(
    ([leftId, left], [rightId, right]) =>
      createdAt(left) - createdAt(right) ||
      (leftId < rightId ? -1 : leftId > rightId ? 1 : 0),
  );
  return [...result, ...rest.map(([, item]) => item)];
}

export async function applyVerified(
  current: Map<string, LocalEntry>,
  changes: Change[],
  verify: Verify,
) {
  const written = new Set<string>();
  for (const { id, entry } of changes) {
    if (!(await verify(id, current.get(id)))) continue;
    if (entry) current.set(id, entry);
    else current.delete(id);
    written.add(id);
  }
  return written;
}
