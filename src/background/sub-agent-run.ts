import { CHAT_PART_STATE } from "../shared/types";
import { getMessages } from "../shared/i18n";
import { RUN_STOP_REASON } from "../shared/run-stop";
import { storage } from "../shared/storage";
import { replyFailureOf, type ReplyFailure } from "../shared/reply-failure";
import { userErrorText } from "../shared/user-errors";
import type { Agent, Chat, ChatMessage } from "../shared/types";
import { recordChatRun, type RecordedRunEnd } from "./chat-recorder";
import { runChat } from "./run-chat";
import * as sessions from "./stream-sessions";
import type { UnattendedRun } from "./tools/types";

type SubAgentProgress = { toolName: string; state?: string };

type ChatLink = Pick<
  Chat,
  "kind" | "parentChatId" | "parentMessageId" | "parentToolCallId" | "taskId"
>;

export async function runBackgroundChat(options: {
  agent: Agent;
  content: string;
  instruction?: string;
  title: string;
  link: ChatLink;
  tabId?: number;
  depth: number;
  unattended?: UnattendedRun;
  messageMetadata?: Record<string, unknown>;
  onStart(chatId: string): void;
  onProgress?(progress: SubAgentProgress[]): void;
  signal?: AbortSignal;
}) {
  const { agent } = options;
  const now = Date.now();
  const assistantId = crypto.randomUUID();
  const user: ChatMessage = {
    id: crypto.randomUUID(),
    role: "user",
    content: options.content,
    createdAt: now,
    metadata: options.messageMetadata,
  };
  let chat: Chat = {
    id: crypto.randomUUID(),
    title: options.title,
    agentId: agent.id,
    ...options.link,
    messages: [
      user,
      {
        id: assistantId,
        role: "assistant",
        content: "",
        parts: [],
        createdAt: now,
        metadata: { runMetrics: { startedAt: now, streamEventIndex: 0 } },
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  const progress: SubAgentProgress[] = [];
  const recorder = await recordChatRun(chat, assistantId, (part) => {
    if (!part.toolName || !options.onProgress) return;
    const existing = progress.find(
      (item) =>
        item.toolName === part.toolName &&
        item.state !== CHAT_PART_STATE.outputAvailable,
    );
    if (existing) existing.state = part.state;
    else progress.push({ toolName: part.toolName, state: part.state });
    options.onProgress(progress.slice(-6));
  });
  options.onStart(chat.id);
  const { session } = recorder;
  const abort = () => sessions.abortSession(chat.id);
  options.signal?.addEventListener("abort", abort, { once: true });
  if (options.signal?.aborted) abort();
  let error: string | undefined;
  let failure: ReplyFailure | undefined;
  let end: RecordedRunEnd = {};
  try {
    const instruction = options.instruction ?? options.content;
    await runChat(session, {
      agentId: agent.id,
      messages: [{ ...user, content: instruction }],
      messageId: assistantId,
      depth: options.depth,
      parentChatId: options.link.parentChatId,
      tabId: options.tabId,
      unattended: options.unattended,
    });
  } catch (cause) {
    const stopped = session.abortController.signal.aborted;
    error = stopped
      ? "The run was stopped."
      : cause instanceof Error
        ? cause.message
        : String(cause);
    failure = stopped ? undefined : replyFailureOf(cause);
    end = stopped
      ? { stopReason: RUN_STOP_REASON.aborted }
      : {
          error: userErrorText(
            cause,
            getMessages(await storage.language.get()),
          ),
          failure,
        };
  } finally {
    options.signal?.removeEventListener("abort", abort);
  }
  chat = await recorder.finish(end);
  const usage = recorder.usage();
  const answer =
    chat.messages
      .find((message) => message.id === assistantId)
      ?.content.trim() || "";
  return {
    chatId: chat.id,
    answer,
    error,
    failure,
    usage,
    visited: chat.sources ?? [],
  };
}

export function runSubAgentChat(options: {
  agent: Agent;
  task: string;
  title: string;
  parent: {
    chatId: string;
    messageId?: string;
    toolCallId: string;
    tabId?: number;
  };
  unattended?: UnattendedRun;
  onStart(chatId: string): void;
  onProgress(progress: SubAgentProgress[]): void;
  signal?: AbortSignal;
}) {
  const { parent } = options;
  return runBackgroundChat({
    agent: options.agent,
    content: options.task,
    title: options.title,
    link: {
      kind: "subagent",
      parentChatId: parent.chatId,
      parentMessageId: parent.messageId,
      parentToolCallId: parent.toolCallId,
    },
    tabId: parent.tabId,
    depth: 1,
    unattended: options.unattended,
    messageMetadata: { subAgent: true, parentChatId: parent.chatId },
    onStart: options.onStart,
    onProgress: options.onProgress,
    signal: options.signal,
  });
}
