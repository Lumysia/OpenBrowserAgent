export function areCdpAvailable() {
  return !!(globalThis as typeof globalThis & { chrome?: typeof chrome }).chrome
    ?.debugger;
}
