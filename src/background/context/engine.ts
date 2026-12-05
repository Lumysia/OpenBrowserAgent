import { errorMessage } from "../../shared/error-message";
import type { AgentMessage } from "@earendil-works/pi-agent-core";
import type { Message } from "@earendil-works/pi-ai";
import { estimateMessageTokens } from "@earendil-works/pi-ai/utils/estimate";
import { ESTIMATED_IMAGE_CHARS } from "../../shared/config";
import type { ArtifactStore } from "../../shared/artifacts";
import {
  buildCompactionPrompt,
  COMPACTION_SYSTEM_PROMPT,
  renderTranscript,
  summaryMessage,
} from "./compaction";
import { CONTEXT_POLICY, tokenChars, type ContextLimits } from "./policy";
import { createToolOutputs } from "./tool-outputs";

type ContextEngineOptions = {
  chatId: string;
  store: ArtifactStore;
  limits: ContextLimits;
  summarizerWindow?: number;
  summarize: (
    system: string,
    prompt: string,
    signal?: AbortSignal,
  ) => Promise<string>;
  onCompacted?: (summary: string) => void;
  onCompactionFailed?: (error: string) => void;
  compactArgs?: (toolName: string) => boolean;
};

export const DROPPED_IMAGE =
  "[An earlier image was removed to save context; take a new screenshot if you need it.]";

export function createContextEngine(options: ContextEngineOptions) {
  const { chatId, store, limits } = options;
  const transcriptChars = tokenChars(
    Math.min(limits.window, options.summarizerWindow || limits.window) *
      CONTEXT_POLICY.helperInputRatio,
  );
  const outputs = createToolOutputs(chatId, store, limits);
  const masks = new Map<string, string>();
  const droppedImages = new Set<string>();
  type ToolCallArguments = Extract<
    Extract<AgentMessage, { role: "assistant" }>["content"][number],
    { type: "toolCall" }
  >["arguments"];
  const argMasks = new Map<string, ToolCallArguments>();
  let compaction: { summary: string; covered: number } | undefined;
  let retryCompactionAbove = 0;

  function view(messages: AgentMessage[]): AgentMessage[] {
    const masked = messages.map((message): AgentMessage => {
      if (message.role === "assistant" && argMasks.size)
        return message.content.some(
          (part) => part.type === "toolCall" && argMasks.has(part.id),
        )
          ? {
              ...message,
              content: message.content.map((part) =>
                part.type === "toolCall" && argMasks.has(part.id)
                  ? { ...part, arguments: argMasks.get(part.id)! }
                  : part,
              ),
            }
          : message;
      if (message.role !== "toolResult") return message;
      const stub = masks.get(message.toolCallId);
      if (stub)
        return { ...message, content: [{ type: "text" as const, text: stub }] };
      if (
        droppedImages.has(message.toolCallId) &&
        message.content.some((part) => part.type === "image")
      )
        return {
          ...message,
          content: [
            ...message.content.filter((part) => part.type !== "image"),
            { type: "text" as const, text: DROPPED_IMAGE },
          ],
        };
      return message;
    });
    if (!compaction) return masked;
    const covered = masked.slice(0, compaction.covered);
    const tail = masked.slice(compaction.covered);
    const task = tail.some((message) => message.role === "user")
      ? []
      : covered.filter((message) => message.role === "user").slice(-1);
    return [
      ...covered.filter((message) => message.role === "system"),
      summaryMessage(compaction.summary),
      ...task,
      ...tail,
    ];
  }

  async function mask(messages: AgentMessage[]) {
    const latestBatch = messages.findLastIndex(
      (message) => message.role === "assistant",
    );
    const candidates: Extract<AgentMessage, { role: "toolResult" }>[] = [];
    const oldCalls = new Set<string>();
    const argCandidates: Array<{ id: string; args: ToolCallArguments }> = [];
    const images: Array<{ id: string; tokens: number; latest: boolean }> = [];
    let recent = 0;
    let maskable = 0;
    for (let index = messages.length - 1; index >= 0; index--) {
      const message = messages[index];
      if (message.role === "assistant" && index < latestBatch)
        for (const part of message.content) {
          if (
            part.type !== "toolCall" ||
            !oldCalls.has(part.id) ||
            argMasks.has(part.id) ||
            !options.compactArgs?.(part.name)
          )
            continue;
          const chars = JSON.stringify(part.arguments).length;
          if (chars < CONTEXT_POLICY.minMaskChars) continue;
          argCandidates.push({ id: part.id, args: part.arguments });
          maskable += Math.ceil(chars / 4);
        }
      if (message.role !== "toolResult") continue;
      const tokens = estimateMessageTokens(message);
      if (
        !droppedImages.has(message.toolCallId) &&
        !masks.has(message.toolCallId) &&
        message.content.some((part) => part.type === "image")
      )
        images.push({
          id: message.toolCallId,
          tokens,
          latest: index > latestBatch,
        });
      recent += tokens;
      if (index > latestBatch || recent <= limits.protectRecentTokens) continue;
      if (index < (compaction?.covered || 0)) break;
      if (!outputs.has(message.toolCallId)) continue;
      oldCalls.add(message.toolCallId);
      if (masks.has(message.toolCallId)) continue;
      if (contentChars(message) < CONTEXT_POLICY.minMaskChars) continue;
      candidates.push(message);
      maskable += tokens;
    }
    const keptOlder = Math.max(
      0,
      CONTEXT_POLICY.imagesKept - images.filter((image) => image.latest).length,
    );
    const droppable = images.filter((image) => !image.latest).slice(keptOlder);
    const candidateIds = new Set(candidates.map((item) => item.toolCallId));
    maskable += droppable.reduce(
      (sum, { id, tokens }) => sum + (candidateIds.has(id) ? 0 : tokens),
      0,
    );
    if (maskable < limits.maskBatchTokens) return;
    for (const { id } of droppable) droppedImages.add(id);
    for (const { id, args } of argCandidates)
      argMasks.set(id, shrinkArguments(args) as ToolCallArguments);
    for (const message of candidates) {
      const handle = await outputs.persist(message.toolCallId);
      if (!handle) continue;
      masks.set(
        message.toolCallId,
        `[Older output masked to save context: ${outputs.describe(message.toolCallId)}. ${contentChars(message)} characters; the full output is "${handle}" (use read).]`,
      );
    }
  }

  async function compact(messages: AgentMessage[], signal?: AbortSignal) {
    const start =
      compaction?.covered ??
      messages.findIndex((message) => message.role !== "system");
    const keep = limits.keepRecentTokens;
    const masked = view(messages);
    const offset = masked.length - messages.length;
    let cut = -1;
    let tail = 0;
    for (let index = messages.length - 1; index > start; index--) {
      tail += estimateMessageTokens(masked[index + offset] as Message);
      const message = messages[index];
      if (message.role !== "user" && message.role !== "assistant") continue;
      if (tail > keep && cut >= 0) break;
      cut = index;
    }
    if (cut <= start) return;
    const region = view(messages.slice(0, cut)).filter(
      (message) => message.role !== "system",
    );
    const summary = (
      await options.summarize(
        COMPACTION_SYSTEM_PROMPT,
        buildCompactionPrompt(
          renderTranscript(region, transcriptChars),
          compaction?.summary,
        ),
        signal,
      )
    ).trim();
    if (!summary) throw new Error("Empty compaction summary");
    compaction = { summary, covered: cut };
    options.onCompacted?.(summary);
  }

  return {
    acceptToolOutput: outputs.accept,
    restoreToolOutput: outputs.restore,
    storeText: outputs.store,
    async transform(messages: AgentMessage[], signal?: AbortSignal) {
      await mask(messages);
      let next = view(messages);
      const tokens = estimateTokens(next);
      if (tokens > limits.compactAtTokens && tokens > retryCompactionAbove) {
        try {
          await compact(messages, signal);
          next = view(messages);
        } catch (error) {
          if (signal?.aborted) throw error;
          options.onCompactionFailed?.(errorMessage(error));
          retryCompactionAbove = tokens + limits.keepRecentTokens;
        }
      }
      return next;
    },
  };
}

function estimateTokens(messages: AgentMessage[]) {
  return messages.reduce(
    (sum, message) => sum + estimateMessageTokens(message as Message),
    0,
  );
}

function contentChars(message: Extract<AgentMessage, { role: "toolResult" }>) {
  return message.content.reduce(
    (sum, part) =>
      sum + (part.type === "text" ? part.text.length : ESTIMATED_IMAGE_CHARS),
    0,
  );
}

export function shrinkArguments(value: unknown): unknown {
  if (typeof value === "string")
    return value.length > CONTEXT_POLICY.shrinkArgumentChars
      ? `${value.slice(0, CONTEXT_POLICY.shrinkArgumentKeepChars)}… [${value.length} chars, already applied]`
      : value;
  if (Array.isArray(value)) return value.map(shrinkArguments);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, shrinkArguments(item)]),
    );
  return value;
}
