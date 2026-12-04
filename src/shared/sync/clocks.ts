import { CLOCK_LOCK } from "../locks";
import { STORAGE_KEYS } from "../storage-keys";
import { hashJson, sameJson } from "./codec";
import { isOrderId } from "./collection";
import { readKey, type StorageArea, type SyncEnv } from "./env";
import {
  afterState,
  compareClocks,
  INITIAL_HLC,
  observeClock,
  parseClock,
  tickClock,
  type Clock,
  type HlcState,
} from "./hlc";
import { maxRootClock, type Root, type SyncRecord } from "./root";

export type Version = {
  clock: Clock;
  deleted?: true;
  dataHash?: string;
  blob?: string;
  data?: unknown;
  seen?: Clock[];
};

export type ClockEntry = Version & {
  local?: true;
  base?: Version;
  sent?: Version;
  own?: Clock[];
  order?: string[];
};

export type Clocks = Record<string, ClockEntry>;

export const clocksKey = (collection: string) =>
  `${STORAGE_KEYS.syncClocks}:${collection}`;

export async function loadClocks(local: StorageArea, collection: string) {
  return (await readKey<Clocks>(local, clocksKey(collection))) ?? {};
}

export async function loadHlc(local: StorageArea) {
  return (await readKey<HlcState>(local, STORAGE_KEYS.syncHlc)) ?? INITIAL_HLC;
}

export const saveHlc = (hlc: HlcState) => ({ [STORAGE_KEYS.syncHlc]: hlc });

export function tickNow(env: SyncEnv, device: string) {
  return env.lock(CLOCK_LOCK, async () => {
    const [clock, hlc] = tickClock(await loadHlc(env.local), device, env.now());
    await env.local.set(saveHlc(hlc));
    return clock;
  });
}

type IssuedClocks = { known: Set<Clock>; oldestSent?: Clock };

export function issuedClocks(entries: Iterable<ClockEntry>): IssuedClocks {
  const known = new Set<Clock>();
  let oldestSent: Clock | undefined;
  for (const entry of entries) {
    for (const clock of [...asked(entry), ...(entry.own ?? [])])
      known.add(clock);
    if (entry.sent && (!oldestSent || entry.sent.clock < oldestSent))
      oldestSent = entry.sent.clock;
  }
  return { known, oldestSent };
}

export function observeRemote(
  env: SyncEnv,
  remote: Root,
  device: string,
  issued: IssuedClocks,
) {
  return env.lock(CLOCK_LOCK, async () => {
    const hlc = await loadHlc(env.local);
    const { known, oldestSent } = issued;
    let foreign = false;
    for (const record of Object.values(remote.records))
      for (const held of [record.clock, ...(record.seen ?? [])])
        if (
          parseClock(held)?.device === device &&
          (afterState(hlc, held) ||
            (!!oldestSent &&
              !known.has(held) &&
              compareClocks(held, oldestSent) > 0))
        )
          foreign = true;
    const newest = maxRootClock(remote);
    const next = newest ? observeClock(hlc, newest) : hlc;
    if (next !== hlc) await env.local.set(saveHlc(next));
    return foreign;
  });
}

export function includes(
  version: { clock: Clock; seen?: Clock[] },
  clock: Clock,
) {
  return version.clock === clock || !!version.seen?.includes(clock);
}

type Held = { clock: Clock; seen?: Clock[] };

const heldBy = (version: Held) => [version.clock, ...(version.seen ?? [])];

export function asked(entry: ClockEntry | undefined): Clock[] {
  if (!entry) return [];
  return [
    ...(entry.local ? [entry.clock] : []),
    ...(entry.sent ? [entry.sent.clock] : []),
  ];
}

function settled(from: ClockEntry | undefined) {
  const keep = asked(from);
  return (from?.own ?? []).filter((clock) => !keep.includes(clock));
}

export const SEEN_KEEP_MS = 90 * 24 * 60 * 60_000;

export function seenFrom(
  clock: Clock,
  versions: Array<Held | undefined>,
  from: ClockEntry | undefined,
) {
  const left = new Set(settled(from));
  const oldest = (parseClock(clock)?.wall ?? 0) - SEEN_KEEP_MS;
  const seen = new Set<Clock>();
  for (const version of versions)
    for (const held of version ? heldBy(version) : []) {
      const wall = parseClock(held)?.wall;
      if (wall && wall >= oldest && held !== clock && !left.has(held))
        seen.add(held);
    }
  return seen.size ? [...seen].sort() : undefined;
}

const versionsOf = (entry: ClockEntry | undefined): Held[] =>
  entry
    ? [entry, entry.base, entry.sent].filter((held): held is Held => !!held)
    : [];

export function ownFrom(
  from: ClockEntry | undefined,
  held: Held[],
  clock?: Clock,
) {
  const holds = new Set([...held, ...versionsOf(from)].flatMap(heldBy));
  const own = (from?.own ?? []).filter((issued) => holds.has(issued));
  if (clock) own.push(clock);
  return own.length ? { own } : {};
}

const withSeen = (seen: Clock[] | undefined) => (seen ? { seen } : {});

export async function versionOf(record: SyncRecord): Promise<Version> {
  if (record.deleted)
    return { clock: record.clock, deleted: true, ...withSeen(record.seen) };
  return {
    clock: record.clock,
    dataHash: await hashJson(record.data),
    ...(record.blob ? { blob: record.blob } : {}),
    ...withSeen(record.seen),
  };
}

export async function baseOf(record: SyncRecord): Promise<Version> {
  const version = await versionOf(record);
  return record.deleted ? version : { ...version, data: record.data };
}

export async function entryOf(
  id: string,
  record: SyncRecord,
  previous?: ClockEntry,
) {
  const entry: ClockEntry = {
    ...(await versionOf(record)),
    ...ownFrom(previous, [record]),
  };
  if (isOrderId(id) && Array.isArray(record.data))
    entry.order = record.data as string[];
  return entry;
}

const sharedVersion = (entry: ClockEntry): Version => ({
  clock: entry.clock,
  ...(entry.deleted ? { deleted: true } : {}),
  ...(entry.dataHash ? { dataHash: entry.dataHash } : {}),
  ...(entry.blob ? { blob: entry.blob } : {}),
  ...withSeen(entry.seen),
});

export type Copy = { data: unknown; blob?: string; size?: number };

export async function changedEntry(
  id: string,
  copy: Copy | null,
  previous: ClockEntry | undefined,
  clock: Clock,
  before?: { data: unknown },
): Promise<ClockEntry> {
  const base = previous?.local
    ? previous.base
    : previous && sharedVersion(previous);
  if (
    base &&
    !previous?.local &&
    before &&
    !base.deleted &&
    (await hashJson(before.data)) === base.dataHash
  )
    base.data = before.data;
  const seen = seenFrom(clock, [previous], previous);
  const entry: ClockEntry = {
    clock,
    local: true,
    ...(base ? { base } : {}),
    ...(previous?.local && previous.sent ? { sent: previous.sent } : {}),
    ...withSeen(seen),
    ...ownFrom(previous, [], clock),
  };
  if (!copy) return { ...entry, deleted: true };
  entry.dataHash = await hashJson(copy.data);
  if (copy.blob) entry.blob = copy.blob;
  if (isOrderId(id) && Array.isArray(copy.data))
    entry.order = copy.data as string[];
  return entry;
}

export async function confirmedEntry(
  id: string,
  current: ClockEntry,
  record: SyncRecord,
): Promise<ClockEntry> {
  if (current.clock === record.clock) return entryOf(id, record, current);
  if (!current.local) return current;
  return { ...unsent(current), base: await baseOf(record) };
}

export async function sentEntry(
  _id: string,
  current: ClockEntry,
  record: SyncRecord,
) {
  return current.local ? { ...current, sent: await baseOf(record) } : current;
}

export function unsent(current: ClockEntry): ClockEntry {
  const { sent: _sent, ...rest } = current;
  return rest;
}

export async function differs(
  copy: Copy | null,
  entry: ClockEntry,
  defaultData?: unknown,
) {
  if (!copy) return !entry.deleted;
  if (entry.deleted)
    return defaultData === undefined || !sameJson(copy.data, defaultData);
  if (entry.order && keepsOrder(copy.data, entry.order)) return false;
  return (
    copy.blob !== entry.blob || (await hashJson(copy.data)) !== entry.dataHash
  );
}

export function keepsOrder(local: unknown, known: unknown) {
  if (!Array.isArray(local) || !Array.isArray(known)) return false;
  let last = -1;
  for (const id of local) {
    const index = known.indexOf(id);
    if (index <= last) return false;
    last = index;
  }
  return true;
}
