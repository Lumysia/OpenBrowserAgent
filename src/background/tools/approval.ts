import { needsApproval } from "../../shared/agents";
import { getMessages } from "../../shared/i18n";
import { storage } from "../../shared/storage";
import { formatMessage } from "../../shared/text";
import { cutText } from "../../shared/text-limit";
import type { QuestionToolAnswer } from "../../shared/types";
import { waitForAnswer } from "../stream-sessions";
import type { ToolContext, ToolDefinition } from "./types";

const DETAIL_MAX_CHARS = 400;

function callDetail(input: Record<string, unknown>) {
  const command = typeof input.command === "string" ? input.command : "";
  return cutText(command || JSON.stringify(input), {
    maxChars: DETAIL_MAX_CHARS,
  });
}

export async function refusedCall(
  tool: ToolDefinition,
  input: Record<string, unknown>,
  context: ToolContext,
) {
  const { run } = context;
  if (tool.effects === "read" || !needsApproval(run.agent, tool.group))
    return undefined;
  if (run.unattended)
    return `${tool.name} needs the user's approval for each use, and this run works on its own. Do not use it.`;
  const t = getMessages(await storage.language.get());
  const allow = t.sidepanel.approvalAllow;
  context.progress({
    awaitingApproval: true,
    approvalQuestions: [
      {
        question: formatMessage(t.sidepanel.approvalQuestion, {
          name: tool.name,
        }),
        options: [
          { label: allow, description: callDetail(input) },
          { label: t.sidepanel.approvalDeny },
        ],
        custom: false,
      },
    ],
  });
  const answers = await waitForAnswer(
    run.session,
    context.toolCallId,
    (raw) => (Array.isArray(raw) && raw.length ? raw : undefined),
    context.signal,
  );
  const chosen = (answers as QuestionToolAnswer[] | undefined)?.[0]
    ?.answers?.[0];
  if (chosen === allow) return undefined;
  return answers
    ? `The user did not allow this call to ${tool.name}. Do not retry it; say what you could not do and why.`
    : `The user did not answer and wrote a message instead, so this call to ${tool.name} did not run.`;
}
