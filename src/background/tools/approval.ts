import { needsApproval } from "../../shared/agents";
import { APPROVAL_DETAIL_MAX_CHARS } from "../../shared/config";
import { getMessages } from "../../shared/i18n";
import { storage } from "../../shared/storage";
import { formatMessage } from "../../shared/text";
import type { QuestionToolAnswer } from "../../shared/types";
import { waitForAnswer } from "../stream-sessions";
import type { ToolContext, ToolDefinition } from "./types";

function callDetail(input: Record<string, unknown>) {
  return Object.entries(input)
    .filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    )
    .map(
      ([key, value]) =>
        `${key}: ${typeof value === "string" ? value : JSON.stringify(value)}`,
    )
    .join("\n");
}

export async function refusedCall(
  tool: ToolDefinition,
  input: Record<string, unknown>,
  context: ToolContext,
) {
  const { run } = context;
  if (!needsApproval(run.agent, tool.group)) return undefined;
  if (run.unattended)
    return `${tool.name} needs the user's approval for each use, and this run works on its own. Do not use it.`;
  const detail = callDetail(input);
  if (detail.length > APPROVAL_DETAIL_MAX_CHARS)
    return `This call to ${tool.name} is too long for the user to review, so it did not run. Send a shorter one.`;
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
          { label: allow, description: detail },
          { label: t.sidepanel.approvalDeny },
        ],
        custom: false,
      },
    ],
  });
  let answers: QuestionToolAnswer[] | undefined;
  try {
    answers = await waitForAnswer(
      run.session,
      context.toolCallId,
      (raw) => (Array.isArray(raw) && raw.length ? raw : undefined),
      context.signal,
    );
  } catch (error) {
    context.signal?.throwIfAborted();
    return `The user did not answer in time, so this call to ${tool.name} did not run. Do not retry it; say what you could not do.`;
  }
  if (answers?.[0]?.answers?.[0] === allow) {
    context.progress({ awaitingApproval: false, approved: true });
    return undefined;
  }
  return answers
    ? `The user did not allow this call to ${tool.name}. Do not retry it; say what you could not do and why.`
    : `The user did not answer and wrote a message instead, so this call to ${tool.name} did not run.`;
}
