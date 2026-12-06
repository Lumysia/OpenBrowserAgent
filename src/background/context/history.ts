import type { AgentMessage } from "@earendil-works/pi-agent-core";
import type {
  Api,
  AssistantMessage,
  ImageContent,
  Message,
  Model,
  TextContent,
  ThinkingContent,
  ToolCall,
} from "@earendil-works/pi-ai";
import {
  base64FromDataUrl,
  isVisionImageMimeType,
} from "../../shared/attachments";
import { MODEL_STOP_NOTE } from "../../shared/model-notes";
import { replyCutOff } from "../../shared/run-stop";
import { toolModelResult, turnSteps } from "../../shared/tool-results";
import {
  isToolPartType,
  toolNameFromPartType,
  type AssistantReplay,
  type ChatMessage,
  type ChatPart,
  type Skill,
  type ToolPartType,
  type UploadedAttachment,
} from "../../shared/types";
import { assistantMessage } from "../pi-provider";
import { getUploadedAttachments, renderMessageText } from "../message-helpers";
import { spentImageText } from "./images";
import type { RestoredOutput } from "./tool-outputs";

type HistoryOptions = {
  model: Model<Api>;
  attachments: UploadedAttachment[];
  hydratedAttachments?: Map<string, UploadedAttachment>;
  tools: boolean;
  skills: Skill[];
  restoreOutput: (output: RestoredOutput) => void;
};

const REPLAYED_PROVIDER = "openbrowseragent-history";

export function historyMessages(
  messages: ChatMessage[],
  options: HistoryOptions,
): Message[] {
  return messages.flatMap((message, index): Message[] => {
    const latest = index === messages.length - 1;
    if (message.role === "assistant") return assistantTurn(message, options);
    const text = renderMessageText(message, {
      latest,
      attachments: latest ? options.attachments : [],
      skills: options.skills,
    });
    const images = (
      latest && options.attachments.length
        ? options.attachments
        : getUploadedAttachments(message).map(
            (item) => options.hydratedAttachments?.get(item.id) || item,
          )
    )
      .filter(
        (item) =>
          item.kind === "image" &&
          item.dataUrl &&
          isVisionImageMimeType(item.type),
      )
      .map((item) => imageContent(item.dataUrl!, item.type));
    return [
      {
        role: "user",
        timestamp: message.createdAt,
        content: [{ type: "text", text }, ...images],
      },
    ];
  });
}

export function imageContent(dataUrl: string, mimeType?: string): ImageContent {
  return {
    type: "image",
    data: base64FromDataUrl(dataUrl),
    mimeType: mimeType || dataUrl.match(/^data:([^;]+)/)?.[1] || "image/png",
  };
}

export function noteCutReplies(messages: AgentMessage[]): AgentMessage[] {
  return messages.map((message) =>
    message.role === "assistant" && message.stopReason === "length"
      ? {
          ...message,
          content: [
            ...message.content,
            { type: "text", text: MODEL_STOP_NOTE.length },
          ],
        }
      : message,
  );
}

function assistantTurn(
  message: ChatMessage,
  options: HistoryOptions,
): Message[] {
  const cut = replyCutOff(message);
  const note = cut ? MODEL_STOP_NOTE[cut.reason] : "";
  const turn = replayedTurn(message, options);
  if (!note) return turn;
  const last = turn[turn.length - 1];
  if (last?.role === "assistant" && !last.content.some(isToolCall))
    return [
      ...turn.slice(0, -1),
      {
        ...last,
        content: [
          ...last.content.filter((part) => part.type !== "text" || part.text),
          { type: "text", text: note },
        ],
      },
    ];
  return [
    ...turn,
    replayedReply(message, options, [{ type: "text", text: note }]),
  ];
}

function isToolCall(part: AssistantMessage["content"][number]) {
  return part.type === "toolCall";
}

function replayedReply(
  message: ChatMessage,
  options: HistoryOptions,
  content: AssistantMessage["content"],
  toolUse = false,
  stepId?: string,
): AssistantMessage {
  const replay = assistantReplay(message.metadata);
  const step = stepId ? replay?.steps?.[stepId] : undefined;
  const provider = step?.provider || replay?.provider;
  const api = step?.api || replay?.api;
  const model = step?.model || replay?.model;
  return {
    ...assistantMessage(options.model),
    ...(provider && api && model
      ? { provider, api: api as Api, model }
      : { provider: REPLAYED_PROVIDER }),
    ...(step?.thinkingLevel !== undefined
      ? { providerThinkingLevel: step.thinkingLevel }
      : {}),
    content,
    stopReason: toolUse ? "toolUse" : "stop",
    timestamp: message.createdAt,
  };
}

function assistantReplay(
  metadata: Record<string, unknown> | undefined,
): AssistantReplay | undefined {
  const replay = metadata?.replay as Partial<AssistantReplay> | undefined;
  return replay &&
    typeof replay.provider === "string" &&
    typeof replay.api === "string" &&
    typeof replay.model === "string"
    ? (replay as AssistantReplay)
    : undefined;
}

function replayedTurn(
  message: ChatMessage,
  options: HistoryOptions,
): Message[] {
  const replay = assistantReplay(message.metadata);
  const steps = turnSteps(message.parts || []);
  const reply = (
    content: AssistantMessage["content"],
    toolUse = false,
    stepId?: string,
  ) => replayedReply(message, options, content, toolUse, stepId);
  if (!steps.length || (!replay && !steps.some((step) => step.calls.length)))
    return [reply([{ type: "text", text: message.content }])];
  const results = replayedResults(
    steps.flatMap((step) => step.calls),
    options,
  );
  if (!options.tools && steps.some((step) => step.calls.length))
    return [
      reply([
        {
          type: "text",
          text: steps
            .map((step) =>
              [step.text, ...step.calls.map((call) => callText(call, results))]
                .filter((item) => item.trim())
                .join("\n\n"),
            )
            .join("\n\n"),
        },
      ]),
    ];
  return steps.flatMap((step): Message[] => {
    const content = replayedStepContent(step.parts, replay, options.tools);
    if (!content.length) return [];
    const calls = options.tools ? step.calls : [];
    return [
      reply(content, calls.length > 0, step.id),
      ...calls.map((call): Message => ({
        role: "toolResult",
        toolCallId: call.id,
        toolName: toolName(call),
        content: [{ type: "text", text: results.get(call.id)!.text }],
        isError: results.get(call.id)!.isError,
        timestamp: message.createdAt,
      })),
    ];
  });
}

function replayedStepContent(
  parts: ChatPart[],
  replay: AssistantReplay | undefined,
  tools: boolean,
): AssistantMessage["content"] {
  const content: AssistantMessage["content"] = [];
  for (const part of parts) {
    if (part.type === "reasoning") {
      if (!replay && part.signature === undefined && !part.redacted) continue;
      if (!part.text && part.signature === undefined && !part.redacted)
        continue;
      const block: ThinkingContent = {
        type: "thinking",
        thinking: part.text || "",
        ...(part.signature !== undefined
          ? { thinkingSignature: part.signature }
          : {}),
        ...(part.redacted ? { redacted: true } : {}),
      };
      content.push(block);
    } else if (part.type === "text") {
      if (replay) {
        if (!part.text && part.signature === undefined) continue;
      } else if (!part.text?.trim()) {
        continue;
      }
      const block: TextContent = {
        type: "text",
        text: part.text || "",
        ...(part.signature !== undefined
          ? { textSignature: part.signature }
          : {}),
      };
      content.push(block);
    } else if (tools && isToolPartType(part.type)) {
      const block: ToolCall = {
        type: "toolCall",
        id: part.id,
        name: toolName(part),
        arguments: rawCallInput(part),
        ...(part.signature !== undefined
          ? { thoughtSignature: part.signature }
          : {}),
        ...(part.namespace !== undefined ? { namespace: part.namespace } : {}),
      };
      content.push(block);
    }
  }
  return content;
}

function replayedResults(calls: ChatPart[], options: HistoryOptions) {
  const results = new Map<string, { text: string; isError: boolean }>();
  for (const call of calls) {
    const result = toolModelResult(call);
    if (options.tools)
      options.restoreOutput({
        toolCallId: call.id,
        toolName: toolName(call),
        input: callInput(call),
        text: result.text,
        artifact: result.artifact,
      });
    results.set(call.id, {
      text: result.image ? spentImageText(result.text) : result.text,
      isError: result.isError,
    });
  }
  return results;
}

function callText(
  call: ChatPart,
  results: Map<string, { text: string; isError: boolean }>,
) {
  const result = results.get(call.id)!;
  return `<tool_call name="${toolName(call)}">${JSON.stringify(rawCallInput(call))}</tool_call>\n<tool_result${result.isError ? ' error="true"' : ""}>\n${result.text}\n</tool_result>`;
}

function toolName(part: ChatPart) {
  return part.toolName || toolNameFromPartType(part.type as ToolPartType);
}

function callInput(part: ChatPart): ToolCall["arguments"] {
  return part.input &&
    typeof part.input === "object" &&
    !Array.isArray(part.input)
    ? (part.input as ToolCall["arguments"])
    : {};
}

function rawCallInput(part: ChatPart): ToolCall["arguments"] {
  const value = part.rawInput !== undefined ? part.rawInput : part.input;
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as ToolCall["arguments"])
    : {};
}
