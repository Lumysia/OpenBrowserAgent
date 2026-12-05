import { TOOL_NAME } from "../../shared/tool-names";
import { callPage } from "../page-agent";
import { refTarget } from "../frame-points";
import type { Step } from "./act-steps";
import type { RunContext } from "./types";

const POSSIBLY_SUBMITTING = new Set(["click", "press", "type"]);

export async function refuseUnconfirmedSubmit(
  run: Pick<RunContext, "tryRun">,
  tabId: number,
  step: Step,
  signal?: AbortSignal,
) {
  const attempt = run.tryRun;
  if (!attempt || !POSSIBLY_SUBMITTING.has(step.action)) return undefined;
  const { value: ref } = await callPage<string | null>(
    refTarget(tabId, step.ref),
    "submits",
    { step },
    signal,
  );
  if (!ref) return undefined;
  if (attempt.confirmedSubmits.delete(ref)) return undefined;
  return `This step submits a form, and this is a try-out of a recorded skill: ask the user first. Call ${TOOL_NAME.ask} with one question that has confirmSubmit: "${ref}" (its options are set for you), then repeat this step only if they choose to submit.`;
}
