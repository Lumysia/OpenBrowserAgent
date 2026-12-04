const lockQueues = new Map<string, Promise<unknown>>();

export function withLock<T>(name: string, operation: () => Promise<T>) {
  const lockName = `openbrowseragent:${name}`;
  if (globalThis.navigator?.locks)
    return navigator.locks.request(lockName, operation) as Promise<T>;
  const next = (lockQueues.get(lockName) || Promise.resolve())
    .catch(() => undefined)
    .then(operation);
  lockQueues.set(lockName, next);
  return next;
}

export function withLocks<T>(
  lock: <R>(name: string, run: () => Promise<R>) => Promise<R>,
  names: string[],
  operation: () => Promise<T>,
) {
  const sorted = [...new Set(names)].sort();
  const step = (index: number): Promise<T> =>
    index === sorted.length
      ? operation()
      : lock(sorted[index], () => step(index + 1));
  return step(0);
}

export const storageLockName = (key: string) => `item:${key}`;

export const SYNC_LOCK = "sync";

export const CLOCK_LOCK = "sync-clocks";
