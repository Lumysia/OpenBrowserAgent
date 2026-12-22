import { useEffect, useRef, useState } from "react";
import {
  releaseSetupProvider,
  setupProgress,
} from "../../src/shared/setup-progress";
import {
  resumeSetupProgress,
  setupHoldsProvider,
  type SetupProgress,
  type SetupStep,
} from "../../src/shared/setup-steps";

export function useSetupProgress() {
  const [progress, setProgress] = useState<SetupProgress>();
  const latest = useRef<SetupProgress>(undefined);
  latest.current = progress;

  useEffect(() => {
    let active = true;
    const stop = setupProgress.watch((stored) => {
      if (active) setProgress(resumeSetupProgress(stored));
    });
    void setupProgress.get().then((stored) => {
      if (active)
        setProgress((current) => current ?? resumeSetupProgress(stored));
    });
    return () => {
      active = false;
      stop();
    };
  }, []);

  function save(change: Partial<SetupProgress>) {
    const next = { ...resumeSetupProgress(latest.current), ...change };
    latest.current = next;
    setProgress(next);
    setupProgress.set(next).catch(console.warn);
  }

  const step = progress?.step;
  const path = progress?.path;
  const providerId = progress?.providerId;
  useEffect(() => {
    if (!step || !providerId || step === "provider") return;
    let current = true;
    void releaseSetupProvider(providerId)
      .then((gone) => {
        const now = latest.current;
        if (!current || now?.providerId !== providerId) return;
        if (now.step === "provider") return;
        if (gone || !setupHoldsProvider(now)) save({ providerId: undefined });
      })
      .catch(console.warn);
    return () => {
      current = false;
    };
  }, [step, path, providerId]);

  return {
    progress,
    goTo: (step: SetupStep) => save({ step }),
    goToPath: (change: Pick<SetupProgress, "step" | "path">) => save(change),
    setProviderId: (providerId: string | undefined) => save({ providerId }),
  };
}
