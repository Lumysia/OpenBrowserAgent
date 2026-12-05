import { useState } from "react";

const foldOpen = new Map<string, boolean>();

export function foldStateKey(...parts: string[]) {
  return parts.join(":");
}

export function useFoldState(key: string, inheritFrom?: string) {
  const [open, setOpen] = useState(
    () =>
      foldOpen.get(key) ??
      (inheritFrom ? foldOpen.get(inheritFrom) : undefined) ??
      false,
  );
  const change = (value: boolean) => {
    foldOpen.set(key, value);
    setOpen(value);
  };
  return [open, change] as const;
}
