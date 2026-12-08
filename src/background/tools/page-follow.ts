import { pageNow, type PageGuard } from "../tasks/page-guard";
import { waitTabComplete } from "./tabs";
import { TOOL_EFFECT, type ToolDefinition, type ToolEffect } from "./types";

function callEffect(
  tool: ToolDefinition,
  input: Record<string, unknown>,
): ToolEffect {
  const { effects } = tool;
  if (typeof effects === "string") return effects;
  if ("byAction" in effects)
    return effects.byAction[String(input.action ?? "")] ?? TOOL_EFFECT.act;
  return TOOL_EFFECT.act;
}

export function startCall(guard: PageGuard | undefined) {
  if (guard) guard.reached = false;
}

export async function endCall(
  guard: PageGuard | undefined,
  call: {
    tool: ToolDefinition;
    input: Record<string, unknown>;
    failed: boolean;
  },
) {
  if (!guard?.reached || call.failed) return;
  if (callEffect(call.tool, call.input) !== TOOL_EFFECT.act) return;
  await waitTabComplete(guard.tabId).catch(() => undefined);
  const now = await pageNow(guard.tabId);
  if (!now || now.generation !== guard.generation + 1) return;
  guard.generation = now.generation;
  guard.documentId = now.documentId;
}
