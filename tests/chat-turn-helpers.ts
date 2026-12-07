import assert from "node:assert/strict";
import { createSystemPrompt } from "../src/background/system-prompt";
import { runPiAgent } from "../src/background/pi-runtime";
import { withTurnContext } from "../src/background/turn-context";
import * as sessions from "../src/background/stream-sessions";
import { normalizeChatContent } from "../src/shared/chats";
import { streamPartFromChunk } from "../src/shared/chat-stream-parts";
import {
  appendAssistantPart,
  discardAssistantParts,
  endAssistantRun,
  updateAssistantRunMetrics,
  updateMessageReplay,
} from "../src/shared/chat-updates";
import type { ProviderId } from "../src/shared/providers";
import type { AiStreamResponse, Chat, ChatMessage } from "../src/shared/types";
import { setupPiRuntime } from "./pi-runtime-helpers";

export function applyRunEvents(
  initial: Chat,
  assistantId: string,
  events: AiStreamResponse[],
): Chat {
  let chat = initial;
  for (const event of events) {
    if (event.type === "chunk") {
      const { delta, part, discard } = streamPartFromChunk(event.chunk);
      chat = discard
        ? discardAssistantParts(chat, assistantId, discard)
        : appendAssistantPart(chat, { messageId: assistantId, delta, part });
    } else if (event.type === "metrics") {
      chat = updateAssistantRunMetrics(chat, assistantId, event.metrics);
    } else if (event.type === "messageReplay") {
      chat = updateMessageReplay(chat, event);
    }
  }
  chat = endAssistantRun(chat, assistantId, { endedAt: Date.now() });
  const normalized = normalizeChatContent(chat);
  return { ...chat, ...normalized };
}

export function makeChat(agentId: string, messages: ChatMessage[]): Chat {
  return {
    id: crypto.randomUUID(),
    title: "Cache check",
    agentId,
    kind: "normal",
    messages,
    createdAt: 1,
    updatedAt: 1,
  };
}

export async function runChatTurn(options: {
  baseUrl: string;
  provider: ProviderId;
  chat: Chat;
  userMessage: ChatMessage;
  turnNotes?: string[];
  modelName?: string;
}) {
  const { baseUrl, provider, userMessage, turnNotes = [] } = options;
  const run = setupPiRuntime(baseUrl, provider);
  run.close();
  const session = sessions.createStreamSession(options.chat.id);
  const assistantId = crypto.randomUUID();
  const chatWithTurn: Chat = {
    ...options.chat,
    messages: [
      ...options.chat.messages,
      userMessage,
      {
        id: assistantId,
        role: "assistant",
        content: "",
        parts: [],
        createdAt: userMessage.createdAt + 1,
      },
    ],
  };
  const system = createSystemPrompt({
    agent: run.options.setup.agent,
    skills: [],
    bridges: 0,
    now: new Date("2026-12-06T12:00:00Z"),
    timeZone: "UTC",
  });
  const requestMessages = withTurnContext(
    [...options.chat.messages, userMessage],
    turnNotes,
  );
  try {
    await runPiAgent({
      ...run.options,
      session,
      model: {
        ...run.options.model,
        ...(options.modelName ? { modelName: options.modelName } : {}),
      },
      system,
      messages: requestMessages,
      messageId: assistantId,
    });
    return applyRunEvents(chatWithTurn, assistantId, session.events);
  } finally {
    sessions.abortSession(options.chat.id);
  }
}

export function assertStartsWithPrefix(previous: unknown[], next: unknown[]) {
  const prevJson = JSON.stringify(previous);
  const nextJson = JSON.stringify(next);
  assert.ok(
    prevJson.startsWith("[") && prevJson.endsWith("]"),
    "expected JSON array",
  );
  assert.ok(next.length > previous.length, "expected next array to grow");
  assert.equal(nextJson.slice(0, prevJson.length - 1), prevJson.slice(0, -1));
  assert.equal(nextJson[prevJson.length - 1], ",");
}
