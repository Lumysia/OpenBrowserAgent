import { useEffect } from "react";
import { useLatest } from "../../src/ui/use-latest";

export type SetupBusyReport = (reason: string | undefined) => void;

export function useSetupBusy(
  onBusy: SetupBusyReport,
  reason: string | undefined,
) {
  const latest = useLatest(onBusy);
  useEffect(() => {
    latest.current(reason);
    return () => latest.current(undefined);
  }, [reason, latest]);
}
