import { mergeChanges } from "./sync/merge-content";

export function rebaseEdit<T>(base: T, edited: T, current: T): T {
  return mergeChanges(base, edited, current);
}

type EditableItem<T> = {
  update(updater: (current: T) => T): Promise<unknown>;
};

export function storeEdit<T>(item: EditableItem<T>, base: T, edited: T) {
  return item.update((current) => rebaseEdit(base, edited, current));
}
