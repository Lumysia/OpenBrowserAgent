export const SETUP_PATHS = ["new", "returning"] as const;

export type SetupPath = (typeof SETUP_PATHS)[number];

export const SETUP_STEPS = [
  "language",
  "path",
  "provider",
  "pages",
  "sync",
  "passphrase",
  "download",
  "done",
] as const;

export type SetupStep = (typeof SETUP_STEPS)[number];

export const SETUP_PATH_STEPS = {
  new: ["language", "path", "provider", "pages", "done"],
  returning: ["language", "path", "sync", "passphrase", "download", "done"],
} as const satisfies Record<SetupPath, readonly SetupStep[]>;

export const DEFAULT_SETUP_PATH: SetupPath = "new";

export const FIRST_SETUP_STEP: SetupStep = SETUP_STEPS[0];

export const NEW_USER_SETUP_STEP: SetupStep = "provider";

export function isSetupStep(value: unknown): value is SetupStep {
  return SETUP_STEPS.includes(value as SetupStep);
}

export function isSetupPath(value: unknown): value is SetupPath {
  return SETUP_PATHS.includes(value as SetupPath);
}

export type SetupProgress = {
  step: SetupStep;
  path?: SetupPath;
  providerId?: string;
  returnTo?: SetupReturn;
};

export type SetupReturn = { tabId: number; hash: string };

export type SetupFacts = {
  hasChatModel: boolean;
  syncOn: boolean;
  keys?: { onServer: boolean; unlocked: boolean };
};

function setupReturn(value: unknown): SetupReturn | undefined {
  const { tabId, hash } = (value ?? {}) as Partial<SetupReturn>;
  return Number.isInteger(tabId) &&
    typeof hash === "string" &&
    hash.startsWith("#")
    ? { tabId: tabId!, hash }
    : undefined;
}

const pathSteps = (path: SetupPath | undefined): readonly SetupStep[] =>
  SETUP_PATH_STEPS[path ?? DEFAULT_SETUP_PATH];

export function resumeSetupProgress(stored: unknown): SetupProgress {
  const value = (stored ?? {}) as Partial<SetupProgress>;
  const path = isSetupPath(value.path) ? value.path : undefined;
  const step =
    isSetupStep(value.step) && pathSteps(path).includes(value.step)
      ? value.step
      : FIRST_SETUP_STEP;
  const providerId =
    typeof value.providerId === "string" && value.providerId
      ? value.providerId
      : undefined;
  const returnTo = setupReturn(value.returnTo);
  return {
    step,
    ...(path && { path }),
    ...(providerId && { providerId }),
    ...(returnTo && { returnTo }),
  };
}

export function setupSteps(
  { step, path }: Pick<SetupProgress, "step" | "path">,
  { keys }: Pick<SetupFacts, "keys">,
): SetupStep[] {
  return pathSteps(path).filter(
    (item) => item !== "passphrase" || !!keys?.onServer || item === step,
  );
}

export function nextSetupStep(
  progress: Pick<SetupProgress, "step" | "path">,
  facts: Pick<SetupFacts, "keys">,
): SetupStep | undefined {
  const steps = setupSteps(progress, facts);
  const index = steps.indexOf(progress.step);
  return index < 0 ? undefined : steps[index + 1];
}

export function previousSetupStep(
  progress: Pick<SetupProgress, "step" | "path">,
  facts: Pick<SetupFacts, "keys">,
): SetupStep | undefined {
  const steps = setupSteps(progress, facts);
  const index = steps.indexOf(progress.step);
  return index > 0 ? steps[index - 1] : undefined;
}

export function setupStepDone(
  { step, path }: Pick<SetupProgress, "step" | "path">,
  facts: SetupFacts,
) {
  switch (step) {
    case "path":
      return !!path;
    case "provider":
      return facts.hasChatModel;
    case "sync":
      return facts.syncOn;
    case "passphrase":
      return !!facts.keys?.unlocked;
    default:
      return true;
  }
}

export function setupForwardAction(
  progress: Pick<SetupProgress, "step" | "path">,
  facts: SetupFacts,
): "next" | "skip" | undefined {
  if (!nextSetupStep(progress, facts)) return undefined;
  if (setupStepDone(progress, facts)) return "next";
  return progress.step === "sync" ? undefined : "skip";
}

export function chooseSetupPath(
  path: SetupPath,
  facts: Pick<SetupFacts, "keys">,
): Pick<SetupProgress, "step" | "path"> {
  return { path, step: nextSetupStep({ step: "path", path }, facts)! };
}

export function setupAsNewUser(): Pick<SetupProgress, "step" | "path"> {
  return { path: "new", step: NEW_USER_SETUP_STEP };
}

export function setupHoldsProvider({
  step,
  path,
}: Pick<SetupProgress, "step" | "path">) {
  const steps = pathSteps(path);
  const provider = steps.indexOf("provider");
  return provider >= 0 && steps.indexOf(step) >= provider;
}

export function setupNeedsProviderNote(step: SetupStep, hasChatModel: boolean) {
  return step === "done" && !hasChatModel;
}
