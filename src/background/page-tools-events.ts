const listeners = new Set<() => void>();

export function onPageToolsChanged(listener: () => void) {
  listeners.add(listener);
}

export function pageToolsChanged() {
  for (const listener of listeners) listener();
}
