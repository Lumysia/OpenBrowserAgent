import { useCallback, useEffect, useRef, useState } from "react";
import { QUICK_FEEDBACK_MS } from "../shared/config";

export function useTransient<T>(ms: number = QUICK_FEEDBACK_MS) {
  const [value, setValue] = useState<T>();
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback(
    (next: T) => {
      window.clearTimeout(timer.current);
      setValue(next);
      timer.current = window.setTimeout(() => setValue(undefined), ms);
    },
    [ms],
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [value, show] as const;
}
