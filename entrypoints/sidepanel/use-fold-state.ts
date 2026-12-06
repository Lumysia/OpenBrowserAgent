import { useState } from "react";

const foldOpen = new Map<string, boolean>();

export function foldStateKey(...parts: string[]) {
  return parts.join(":");
}

export function useFoldState(key: string, fallback = false) {
  const [chosen, setChosen] = useState(() => foldOpen.get(key));
  const change = (value: boolean) => {
    foldOpen.set(key, value);
    setChosen(value);
  };
  return [chosen ?? fallback, change] as const;
}
