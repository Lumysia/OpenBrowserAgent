import {
  Agent,
  type AgentEvent,
  type AgentMessage,
} from "@earendil-works/pi-agent-core";
import type { UserMessage } from "@earendil-works/pi-ai";
import type { AiStreamResponse } from "../shared/types";
import { ABORT_CHAT_STREAMS } from "../shared/chat-stream-control";
import { failureReply, type RuntimeReply } from "../shared/runtime-messages";
import { TOOL_NAME } from "../shared/tool-names";

const STREAM_SESSION_RETENTION_MS = 5 * 60_000;
const QUESTION_TIMEOUT_MS = 10 * 60_000;
const KEEPALIVE_INTERVAL_MS = 20_000;

export type QueuedUserMessage = UserMessage & { queueId: string };

type QuestionWaiter = {
  held?: Array<(waiter: QuestionWaiter) => void>;
  answer(answers: unknown): void;
  skip(): void;
};

export type StreamSession = {
  chatId: string;
  abortController: AbortController;
  events: AiStreamResponse[];
  nextSequence: number;
  ports: Set<chrome.runtime.Port>;
  observers: Set<(event: AiStreamResponse) => void>;
  questions: Map<string, QuestionWaiter>;
  agent: Agent;
  cleanupTimeout?: ReturnType<typeof setTimeout>;
  stopping?: boolean;
};

const activeStreamSessions = new Map<string, StreamSession>();
const portSessions = new WeakMap<chrome.runtime.Port, StreamSession>();
let keepalive: ReturnType<typeof setInterval> | undefined;

export function createStreamSession(chatId: string) {
  abortSession(chatId);
  const session: StreamSession = {
    chatId,
    abortController: new AbortController(),
    events: [],
    nextSequence: 1,
    ports: new Set(),
    observers: new Set(),
    questions: new Map(),
    agent: new Agent({
      streamFn: () => {
        throw new Error("The run has not configured a provider stream.");
      },
      steeringMode: "all",
      followUpMode: "all",
      toolExecution: "parallel",
    }),
  };
  activeStreamSessions.set(chatId, session);
  updateKeepalive();
  return session;
}

export function isChatRunning(chatId: string) {
  const session = activeStreamSessions.get(chatId);
  return !!session && !session.cleanupTimeout;
}

export function getPortSession(port: chrome.runtime.Port) {
  return portSessions.get(port);
}

export function attachPortToSession(
  port: chrome.runtime.Port,
  session: StreamSession,
  afterSequence: number | undefined,
) {
  session.ports.add(port);
  portSessions.set(port, session);
  session.events
    .filter((event) => !afterSequence || (event.sequence || 0) > afterSequence)
    .forEach((event) => post(port, event));
}

export function attachStream(
  port: chrome.runtime.Port,
  chatId: string,
  afterSequence: number | undefined,
) {
  const session = activeStreamSessions.get(chatId);
  if (!session) return post(port, { type: "notRunning" });
  attachPortToSession(port, session, afterSequence);
}

export function detachPort(port: chrome.runtime.Port) {
  portSessions.get(port)?.ports.delete(port);
  portSessions.delete(port);
}

export function abortSession(chatId: string) {
  const session = activeStreamSessions.get(chatId);
  if (!session) return;
  if (session.cleanupTimeout) return releaseSession(session);
  session.stopping = true;
  activeStreamSessions.delete(chatId);
  session.agent.clearAllQueues();
  session.abortController.abort();
  updateKeepalive();
}

export function handleChatStreamControlMessage(
  message: unknown,
  sendResponse: (reply: RuntimeReply) => void,
) {
  if (
    !message ||
    typeof message !== "object" ||
    !("type" in message) ||
    message.type !== ABORT_CHAT_STREAMS
  )
    return false;
  if (
    !("chatIds" in message) ||
    !Array.isArray(message.chatIds) ||
    !message.chatIds.every((id) => typeof id === "string" && id.length > 0)
  ) {
    sendResponse(failureReply(new Error("Chat IDs are required.")));
    return true;
  }
  message.chatIds.forEach(abortSession);
  sendResponse({ ok: true });
  return true;
}

export function trackQuestions(session: StreamSession, event: AgentEvent) {
  if (event.type === "tool_execution_end")
    session.questions.delete(event.toolCallId);
  if (event.type !== "message_end" || event.message.role !== "assistant")
    return;
  for (const block of event.message.content)
    if (block.type === "toolCall" && block.name === TOOL_NAME.ask)
      openQuestion(session, block.id);
}

export function openQuestion(session: StreamSession, toolCallId: string) {
  const held: NonNullable<QuestionWaiter["held"]> = [];
  session.questions.set(toolCallId, {
    held,
    answer: (answers) => held.push((waiter) => waiter.answer(answers)),
    skip: () => held.push((waiter) => waiter.skip()),
  });
}

export function waitForAnswer<T>(
  session: StreamSession,
  toolCallId: string,
  parse: (answers: unknown) => T | undefined,
  signal?: AbortSignal,
) {
  return new Promise<T | undefined>((resolve, reject) => {
    const held = session.questions.get(toolCallId)?.held;
    const finish = (error?: Error, answers?: T) => {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", onAbort);
      session.questions.delete(toolCallId);
      if (error) reject(error);
      else resolve(answers);
    };
    const onAbort = () =>
      finish(
        new Error("Question was canceled because the chat stream closed."),
      );
    const timeout = setTimeout(
      () => finish(new Error("Timed out waiting for the user's answer.")),
      QUESTION_TIMEOUT_MS,
    );
    const waiter: QuestionWaiter = {
      answer(raw) {
        const answers = parse(raw);
        if (answers !== undefined) finish(undefined, answers);
      },
      skip: () => finish(),
    };
    session.questions.set(toolCallId, waiter);
    signal?.addEventListener("abort", onAbort, { once: true });
    if (signal?.aborted) onAbort();
    held?.forEach((reply) => reply(waiter));
  });
}

export function answerQuestion(
  session: StreamSession,
  toolCallId: string,
  answers: unknown,
) {
  session.questions.get(toolCallId)?.answer(answers);
}

export function isQueuedMessage(
  message: AgentMessage,
): message is QueuedUserMessage {
  return message.role === "user" && "queueId" in message;
}

export function queueMessage(
  session: StreamSession,
  message: { id: string; content: string },
) {
  [...session.questions.values()].forEach((question) => question.skip());
  const next: QueuedUserMessage = {
    role: "user",
    queueId: message.id,
    content: message.content,
    timestamp: Date.now(),
  };
  const queued = session.agent.peekQueuedMessages();
  const index = queued.findIndex(
    (item) => isQueuedMessage(item) && item.queueId === message.id,
  );
  if (index < 0) return session.agent.steer(next);
  queued[index] = next;
  replaceQueue(session.agent, queued);
}

export function deleteQueuedMessage(session: StreamSession, id: string) {
  replaceQueue(
    session.agent,
    session.agent
      .peekQueuedMessages()
      .filter((message) => !isQueuedMessage(message) || message.queueId !== id),
  );
}

function replaceQueue(agent: Agent, messages: AgentMessage[]) {
  agent.clearSteeringQueue();
  messages.forEach((message) => agent.steer(message));
}

export function scheduleSessionCleanup(session: StreamSession) {
  if (session.stopping) return releaseSession(session);
  if (
    activeStreamSessions.get(session.chatId) !== session ||
    session.cleanupTimeout
  )
    return;
  session.cleanupTimeout = setTimeout(
    () => releaseSession(session),
    STREAM_SESSION_RETENTION_MS,
  );
  updateKeepalive();
}

function updateKeepalive() {
  const running = [...activeStreamSessions.values()].some(
    (session) => !session.cleanupTimeout,
  );
  if (running && !keepalive)
    keepalive = setInterval(() => {
      globalThis.chrome?.runtime?.getPlatformInfo?.().catch(() => undefined);
    }, KEEPALIVE_INTERVAL_MS);
  if (!running && keepalive) {
    clearInterval(keepalive);
    keepalive = undefined;
  }
}

function releaseSession(session: StreamSession) {
  session.stopping = false;
  if (session.cleanupTimeout) clearTimeout(session.cleanupTimeout);
  if (activeStreamSessions.get(session.chatId) === session)
    activeStreamSessions.delete(session.chatId);
  session.ports.forEach((port) => portSessions.delete(port));
  session.ports.clear();
  session.questions.clear();
  session.observers.clear();
  session.events.length = 0;
  session.agent.clearAllQueues();
  updateKeepalive();
}

export function postToSession(
  session: StreamSession,
  message: AiStreamResponse,
) {
  if (activeStreamSessions.get(session.chatId) !== session && !session.stopping)
    return;
  const event = { ...message, sequence: session.nextSequence++ };
  session.events.push(event);
  session.ports.forEach((port) => post(port, event));
  session.observers.forEach((observe) => observe(event));
}

export function post(port: chrome.runtime.Port, message: AiStreamResponse) {
  try {
    port.postMessage(message);
  } catch (error) {
    console.warn("Failed to post ai-stream message", error);
  }
}
