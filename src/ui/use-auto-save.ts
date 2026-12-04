import { useEffect, useRef } from "react";
import { AUTO_SAVE_DELAY_MS } from "../shared/config";
import { canonicalJson } from "../shared/sync/codec";
import { useLatest } from "./use-latest";

export function useAutoSave<T>(value: T, saved: T, save: (value: T) => void) {
  const key = canonicalJson(value);
  const pending = useRef<T | undefined>(undefined);
  const latest = useLatest({ save, savedKey: canonicalJson(saved) });

  useEffect(() => {
    if (key === latest.current.savedKey) {
      pending.current = undefined;
      return;
    }
    pending.current = value;
    const timer = setTimeout(() => {
      pending.current = undefined;
      latest.current.save(value);
    }, AUTO_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [key]);

  useEffect(
    () => () => {
      if (pending.current !== undefined) latest.current.save(pending.current);
    },
    [latest],
  );
}
