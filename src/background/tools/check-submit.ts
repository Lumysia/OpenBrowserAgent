import { TOOL_NAME } from "../../shared/tool-names";
import { callPage } from "../page-agent";
import { refTarget } from "../frame-points";
import type { Step } from "./act-steps";
import type { RunContext } from "./types";

const POSSIBLY_SUBMITTING = new Set(["click", "press", "type"]);

export async function refuseUnconfirmedSubmit(
  run: Pick<RunContext, "skillCheck">,
  tabId: number,
  step: Step,
  signal?: AbortSignal,
) {
  const check = run.skillCheck;
  if (!check || !POSSIBLY_SUBMITTING.has(step.action)) return undefined;
  const { value: ref } = await callPage<string | null>(
    refTarget(tabId, step.ref),
    "submits",
    { step },
    signal,
  );
  if (!ref) return undefined;
  if (check.confirmedSubmits.delete(ref)) return undefined;
  return `This step submits a form, and this is a check run: ask the user first. Call ${TOOL_NAME.ask} with one question that has confirmSubmit: "${ref}" (its options are set for you), then repeat this step only if they choose to submit.`;
}
