import type { AgentTool } from "@earendil-works/pi-agent-core";
import { toToolDeclaration } from "@earendil-works/pi-ai/utils/transcript";
import { isVisionImageMimeType } from "../shared/attachments";
import { readChatAttachment } from "../shared/chat-attachments";
import { TOOL_LIMIT_NOTICE } from "../shared/model-notes";
import { TOOL_NAME } from "../shared/tool-names";
import {
  AI_TEXT_CHUNK_TYPE,
  CHAT_PART_STATE,
  type AiStreamResponse,
  type ChatMessage,
  type ChatSource,
  type ToolModelResult,
  type UploadedAttachment,
} from "../shared/types";
import { ReplyFailureError, type ReplyFailure } from "../shared/reply-failure";
import { createEventHandler } from "./pi-events";
import { getUploadedAttachments } from "./message-helpers";
import {
  createProviderStream,
  piModel,
  requestText,
  type ProviderModel,
} from "./pi-provider";
import { indexedDbArtifacts, type ArtifactStore } from "../shared/artifacts";
import { createContextEngine } from "./context/engine";
import { receivedNote } from "./context/images";
import {
  historyMessages,
  imageContent,
  noteCutReplies,
} from "./context/history";
import { CONTEXT_POLICY, contextLimits, tokenChars } from "./context/policy";
import { clampWorkingBudget } from "../shared/config";
import { createToolSet } from "./tools/registry";
import { runTool } from "./tools/run-tool";
import type { RunContext } from "./tools/types";
import {
  postToSession,
  trackQuestions,
  type StreamSession,
} from "./stream-sessions";
import { toolPartEvent, type ToolPartState } from "./tool-part-event";

export type RunSetup = Omit<
  RunContext,
  | "chatId"
  | "session"
  | "storeArtifact"
  | "readArtifact"
  | "askHelper"
  | "addUsage"
  | "helperInputChars"
  | "limits"
  | "visited"
  | "onEnd"
>;

export async function runPiAgent(options: {
  session: StreamSession;
  model: ProviderModel;
  helperModel: ProviderModel;
  system: string;
  messages: ChatMessage[];
  setup: RunSetup;
  maxToolSteps: number;
  messageId?: string;
  attachmentRetryNotice?: string;
  artifacts?: ArtifactStore;
}) {
  const {
    session,
    model,
    helperModel,
    system,
    messages,
    setup,
    maxToolSteps,
    attachmentRetryNotice,
  } = options;
  const { agent, chatId } = session;
  const signal = session.abortController.signal;
  const post = (message: AiStreamResponse) => postToSession(session, message);
  const events = createEventHandler(post, options.messageId);
  const resolved = piModel(model);
  const limits = contextLimits(
    resolved.contextWindow,
    clampWorkingBudget(setup.preferences.workingBudgetTokens),
  );
  const helperWindow = piModel(helperModel).contextWindow;
  let failure: ReplyFailure | undefined;
  const stream = createProviderStream(
    model,
    setup.preferences.reasoningEffort,
    () => {
      if (!attachmentRetryNotice) return;
      const id = crypto.randomUUID();
      post({ type: "chunk", chunk: { type: "text-start", id } });
      post({
        type: "chunk",
        chunk: {
          type: "text-delta",
          id,
          delta: `${attachmentRetryNotice}\n\n`,
        },
      });
      post({ type: "chunk", chunk: { type: "text-end", id } });
    },
    (reported) => {
      failure = reported;
    },
  );
  const askHelper = async (
    helperSystem: string,
    prompt: string,
    abortSignal?: AbortSignal,
  ) => {
    const result = await requestText(
      helperModel,
      { system: helperSystem, prompt },
      { signal: abortSignal },
    );
    events.recordUsage(result.usage);
    return result.text;
  };
  const store = options.artifacts || indexedDbArtifacts;
  const endings: Array<() => unknown> = [];
  const run: RunContext = {
    ...setup,
    chatId,
    visited: { current: getMessageSources(messages) },
    session,
    askHelper,
    addUsage: events.addUsage,
    onEnd: (cleanup) => void endings.push(cleanup),
    helperInputChars: tokenChars(
      helperWindow * CONTEXT_POLICY.helperInputRatio,
    ),
    limits,
    storeArtifact: (label, text) => context.storeText(label, text),
    readArtifact: async (handle) =>
      (await store.get(chatId, handle)) ||
      (setup.parentChatId
        ? await store.get(setup.parentChatId, handle)
        : undefined),
  };
  const toolSet = createToolSet(run, loadedTools(messages));
  const context = createContextEngine({
    chatId,
    store,
    limits,
    summarizerWindow: helperWindow,
    summarize: askHelper,
    compactArgs: (name) => !!toolSet.find(name)?.compactArgs,
    onCompacted: (summary) =>
      post({
        type: "chunk",
        chunk: {
          type: AI_TEXT_CHUNK_TYPE.contextSummary,
          id: crypto.randomUUID(),
          text: summary,
        },
      }),
    onCompactionFailed: (error) =>
      post({
        type: "chunk",
        chunk: {
          type: AI_TEXT_CHUNK_TYPE.contextSummary,
          id: crypto.randomUUID(),
          error,
        },
      }),
  });
  let steps = 0;
  const tools = (): AgentTool[] =>
    maxToolSteps <= 0
      ? []
      : toolSet.declared().map((tool) => ({
          name: tool.name,
          label: tool.name,
          description: tool.description,
          parameters: tool.parameters as AgentTool["parameters"],
          executionMode:
            tool.readOnly || tool.parallel ? "parallel" : "sequential",
          async execute(toolCallId, params, toolSignal) {
            const input = (params || {}) as Record<string, unknown>;
            const postPart = (
              state: ToolPartState,
              output?: Record<string, unknown>,
              result?: ToolModelResult,
            ) =>
              post(
                toolPartEvent({
                  toolName: tool.name,
                  toolCallId,
                  state,
                  input,
                  output,
                  result,
                }),
              );
            postPart(CHAT_PART_STATE.inputAvailable);
            const outcome = await runTool(tool, input, {
              run,
              toolCallId,
              messageId: events.messageId,
              signal: toolSignal,
              progress: (details) =>
                postPart(CHAT_PART_STATE.inputAvailable, details),
            });
            toolSignal?.throwIfAborted();
            const accepted = await context.acceptToolOutput({
              toolCallId,
              toolName: tool.name,
              input,
              text: outcome.text,
              bounded: !!tool.boundedOutput,
              repeatable:
                !!tool.readOnly &&
                !outcome.isError &&
                tool.name !== TOOL_NAME.read,
            });
            const { artifact } = accepted;
            const image = outcome.image;
            const described = image
              ? `${accepted.text}\n${receivedNote(Date.now())}`
              : accepted.text;
            const text = described;
            postPart(
              outcome.isError
                ? CHAT_PART_STATE.outputError
                : CHAT_PART_STATE.outputAvailable,
              outcome.output,
              {
                text,
                ...(image ? { image: true } : {}),
                ...(artifact ? { artifact } : {}),
              },
            );
            return {
              content: [
                { type: "text" as const, text },
                ...(image ? [imageContent(image.dataUrl, image.type)] : []),
              ],
              details: { output: outcome.output },
              isError: outcome.isError,
            };
          },
        }));
  agent.state.model = resolved;
  agent.state.tools = tools();
  agent.state.messages = [
    {
      role: "system",
      content: system,
      ...(maxToolSteps > 0
        ? { toolsAdded: toolSet.base().map(toToolDeclaration) }
        : {}),
      timestamp: Date.now(),
    },
  ];
  agent.streamFunction = (...args) => {
    events.requestStarted();
    return stream(...args);
  };
  agent.sessionId = chatId;
  agent.prepareRequest = () => events.acknowledgeConsumedMessages();
  agent.transformContext = (transcript, abortSignal) =>
    context.transform(noteCutReplies(transcript), abortSignal);
  agent.beforeToolCall = async () =>
    steps >= maxToolSteps
      ? { block: true, reason: TOOL_LIMIT_NOTICE }
      : undefined;
  agent.finishTurn = ({ toolResults }) => {
    if (toolResults.length) steps++;
    if (steps > maxToolSteps + 1) return { action: "end" };
  };
  agent.prepareNextTurnWithContext = ({ context: next }) => {
    const nextTools = tools();
    agent.state.tools = nextTools;
    return { context: { ...next, tools: nextTools } };
  };
  const unsubscribe = agent.subscribe((event) => {
    trackQuestions(session, event);
    events.handle(event);
  });
  const abort = () => agent.abort();
  signal.addEventListener("abort", abort, { once: true });
  try {
    const hydratedAttachments = await hydrateHistoryAttachments(
      messages,
      signal,
    );
    const initialHistory = historyMessages(messages, {
      model: resolved,
      attachments: setup.attachments,
      hydratedAttachments,
      tools: agent.state.tools.length > 0,
      skills: setup.skills,
      restoreOutput: context.restoreToolOutput,
    });
    const latestSource = messages.at(-1);
    const latestRendered = initialHistory.at(-1);
    if (
      latestSource?.role === "user" &&
      !latestSource.metadata?.internalRetry &&
      latestRendered?.role === "user" &&
      Array.isArray(latestRendered.content) &&
      latestRendered.content[0]?.type === "text"
    ) {
      post({
        type: "messageReplay",
        messageId: latestSource.id,
        modelText: latestRendered.content[0].text,
      });
    }
    await agent.prompt(initialHistory);
    signal.throwIfAborted();
    if (agent.state.errorMessage)
      throw failure
        ? new ReplyFailureError(agent.state.errorMessage, failure)
        : new Error(agent.state.errorMessage);
  } finally {
    signal.removeEventListener("abort", abort);
    unsubscribe();
    await Promise.allSettled(endings.map(async (cleanup) => cleanup()));
  }
}

async function hydrateHistoryAttachments(
  messages: ChatMessage[],
  signal: AbortSignal,
) {
  const missingIds = [
    ...new Set(
      messages.slice(0, -1).flatMap((message) =>
        message.role === "user"
          ? getUploadedAttachments(message)
              .filter(
                (item) =>
                  item.id &&
                  item.kind === "image" &&
                  !item.dataUrl &&
                  isVisionImageMimeType(item.type),
              )
              .map((item) => item.id)
          : [],
      ),
    ),
  ];
  if (!missingIds.length) return undefined;
  const loaded = await Promise.all(
    missingIds.map(async (id) => {
      const item = (await readChatAttachment(id, signal).catch(
        () => undefined,
      )) as UploadedAttachment | undefined;
      return item?.dataUrl ? ([id, item] as const) : undefined;
    }),
  );
  const map = new Map(loaded.filter((entry) => entry !== undefined));
  return map.size ? map : undefined;
}

function loadedTools(messages: ChatMessage[]) {
  return messages.flatMap((message) =>
    (message.parts || []).flatMap((part) => {
      if (!part.toolName) return [];
      const loaded = (part.output as { loaded?: unknown } | undefined)?.loaded;
      return part.toolName === TOOL_NAME.toolSearch && Array.isArray(loaded)
        ? loaded.map(String)
        : [part.toolName];
    }),
  );
}

function getMessageSources(messages: ChatMessage[]): ChatSource[] {
  const latest = messages[messages.length - 1];
  return Array.isArray(latest?.metadata?.sources)
    ? (latest.metadata.sources as ChatSource[])
    : [];
}
