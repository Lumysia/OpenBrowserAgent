import { isRecord } from "./values";
import { READ_KEYS } from "./read-ids";
import { sameJson } from "./sync/codec";

export function keepStoredForm<T>(stored: unknown, shown: T, next: T): T {
  if (stored === undefined && !Array.isArray(shown)) return next;
  if (sameJson(shown, next)) return (stored ?? next) as T;
  if (isRecord(stored) && isRecord(shown) && isRecord(next))
    return keepFields(stored, shown, next) as T;
  if (Array.isArray(shown) && Array.isArray(next))
    if (stored === undefined || Array.isArray(stored))
      return keepItems(stored ?? [], shown, next) as T;
  return next;
}

type Fields = Record<string, unknown>;

function keepFields(stored: Fields, shown: Fields, next: Fields) {
  const result: Fields = {};
  for (const [key, value] of Object.entries(next)) {
    if (!(key in shown)) result[key] = value;
    else if (!(key in stored)) {
      if (sameJson(shown[key], value)) continue;
      result[key] = keepStoredForm(undefined, shown[key], value);
    } else result[key] = keepStoredForm(stored[key], shown[key], value);
  }
  for (const key of Object.keys(stored))
    if (!(key in shown) && !(key in next)) result[key] = stored[key];
  return result;
}

const ID_FIELDS = Object.keys(READ_KEYS);

function keepItems(stored: unknown[], shown: unknown[], next: unknown[]) {
  const items = [...shown, ...next];
  const field = ID_FIELDS.find((name) =>
    items.every((item) => isRecord(item) && typeof item[name] === "string"),
  );
  if (!field) return next;
  const readKey = READ_KEYS[field];
  const idOf = (item: unknown) => (item as Fields)[field] as string;
  const storedKeys = stored.map(readKey);
  const storedIds = new Set(storedKeys);
  const shownIds = new Set(shown.map(idOf));
  const nextIds = new Set(next.map(idOf));
  const storedById = uniqueById(stored, storedKeys);
  const shownById = uniqueById(shown, shown.map(idOf));
  const order = (list: unknown[], ids: Set<string | undefined>) =>
    list.map(idOf).filter((id) => ids.has(id));
  const reordered = !sameJson(order(next, shownIds), order(shown, nextIds));
  const result: unknown[] = [];
  const keys: Array<string | undefined> = [];
  const keep = (item: unknown, id: string | undefined, at = result.length) => {
    result.splice(at, 0, item);
    keys.splice(at, 0, id);
  };
  for (const item of next) {
    const id = idOf(item);
    const before = shownById.get(id);
    if (before === undefined) keep(item, id);
    else if (!storedIds.has(id)) {
      if (reordered || !sameJson(before, item)) keep(item, id);
    } else if (storedById.has(id))
      keep(keepStoredForm(storedById.get(id), before, item), id);
    else keep(item, id);
  }
  let index = 0;
  stored.forEach((item, at) => {
    const id = storedKeys[at];
    if (id === undefined || (!shownIds.has(id) && !nextIds.has(id)))
      keep(item, undefined, index++);
    else {
      const found = keys.indexOf(id);
      if (found >= 0) index = found + 1;
    }
  });
  return result.map((item, at) => {
    const id = keys[at];
    return id === undefined || readKey(item, at) === id
      ? item
      : { ...(item as Fields), [field]: id };
  });
}

function uniqueById(items: unknown[], ids: Array<string | undefined>) {
  const byId = new Map<string, unknown>();
  const repeated = new Set<string>();
  for (const [index, item] of items.entries()) {
    const id = ids[index];
    if (id === undefined) continue;
    if (byId.has(id)) repeated.add(id);
    byId.set(id, item);
  }
  for (const id of repeated) byId.delete(id);
  return byId;
}
