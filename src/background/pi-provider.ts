import type { StreamFn } from "@earendil-works/pi-agent-core";
import type {
  Api,
  Model,
  Message,
  AssistantMessage,
  AssistantMessageEvent,
  ProviderResponse,
  ModelThinkingLevel,
  ThinkingLevel,
} from "@earendil-works/pi-ai";
import * as chatApi from "@earendil-works/pi-ai/api/openai-completions";
import * as responsesApi from "@earendil-works/pi-ai/api/openai-responses";
import * as anthropicApi from "@earendil-works/pi-ai/api/anthropic-messages";
import * as googleApi from "@earendil-works/pi-ai/api/google-generative-ai";
import type { Usage } from "@earendil-works/pi-ai";
import { AssistantMessageEventStream } from "@earendil-works/pi-ai/utils/event-stream";
import { retryDelayMs } from "@earendil-works/pi-ai/utils/retry";
import { normalizeContext } from "@earendil-works/pi-ai/utils/transcript";
import {
  QUICK_TASK_REASONING,
  type RequestReasoning,
} from "../shared/reasoning";
import { delay } from "../shared/cancellation";
import { errorMessage } from "../shared/error-message";
import { providerAuthHeader } from "../shared/providers";
import { retriesUnauthorized } from "../shared/sign-in/tokens";
import {
  failedAfterEnd,
  failedBeforeRequest,
  signInUnauthorized,
} from "./reply-failure-report";
import type { ReplyFailure } from "../shared/reply-failure";
import { providerApiUrl } from "../shared/provider-urls";
import type { ThinkingSwitch } from "../shared/thinking-switch";
import type { ProviderId } from "../shared/providers";
import {
  MODEL_REFUSAL,
  type ModelRef,
  type ModelRefusal,
} from "../shared/model-limits";
import {
  IMAGE_OMITTED_NOTE,
  internalInstruction,
  TEXT_ONLY_INSTRUCTION,
} from "../shared/model-notes";
import { CONTEXT_POLICY } from "./context/policy";
import { knownLimits, knownOutputLimit, modelRoute } from "./model-catalog";
import { catalogProvider } from "../shared/provider-catalog";
import type { SignInId } from "../shared/provider-sign-in";
import { providerRequestKey } from "../shared/sign-in/flows";
import { knownRefusals, rememberRefusal } from "./model-limits";
import { chatReasoning } from "./thinking-levels";
import {
  requestThinking,
  withoutThinkingCompat,
  thinkingFieldNames,
  withVisibleThinking,
} from "./request-thinking";
import {
  FIELD_REJECTION_STATUSES,
  rejectsField,
  requestRejection,
} from "./request-rejection";
import { dropWatch } from "./drop-watch";
import { anchorPromptCache } from "./prompt-cache";
import {
  REPLY_RETRY,
  type EndedReply,
  replacesEarlierAttempt,
  replyEvents,
} from "./reply-attempts";

export type ProviderModel = {
  provider: ProviderId;
  catalog?: string;
  providerId?: string;
  signIn?: SignInId;
  apiKey: string;
  baseUrl: string;
  modelName: string;
  contextLength?: number;
  thinkingSwitch?: ThinkingSwitch;
  thinkingLevels?: readonly ThinkingLevel[];
  reportedLevels?: readonly ModelThinkingLevel[];
  ref?: ModelRef;
};

const STATELESS_REQUESTS = { supportsMessageThreads: false } as const;

function withoutInlineTools(model: Model<Api>): Model<Api> {
  return {
    ...model,
    compat: model.api === "anthropic-messages" ? STATELESS_REQUESTS : undefined,
  } as Model<Api>;
}

const REQUEST_COMPAT: Partial<Record<Api, object>> = {
  "anthropic-messages": {
    supportsMidConvoSystemMessages: true,
    supportsMidConvoToolChanges: true,
    ...STATELESS_REQUESTS,
  },
  "openai-completions": {
    supportsStore: false,
    supportsDeveloperRole: false,
    supportsFinishReason: true,
    supportsStrictMode: false,
    thinkingFormat: "openai",
  },
};

export function piModel(model: ProviderModel): Model<Api> {
  const { api, baseUrl, known, template } = modelRoute(model);
  const source = known ?? template;
  const limits = knownLimits(model);
  const compat = {
    ...REQUEST_COMPAT[api],
    ...(model.catalog && source?.api === api
      ? withoutThinkingCompat(source.compat)
      : undefined),
  };
  return {
    id: model.modelName,
    name: model.modelName,
    api,
    provider: model.catalog ?? model.provider,
    baseUrl,
    reasoning: known?.reasoning ?? true,
    thinkingLevelMap: { off: null },
    input: known?.input ?? ["text", "image"],
    contextWindow:
      model.contextLength ||
      limits?.contextWindow ||
      CONTEXT_POLICY.defaultContextWindow,
    maxTokens: limits?.maxTokens || CONTEXT_POLICY.fallbackOutputTokens,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    ...(Object.keys(compat).length ? { compat } : {}),
  } as Model<Api>;
}

export function assistantMessage(model: Model<Api>): AssistantMessage {
  return {
    role: "assistant",
    content: [],
    api: model.api,
    provider: model.provider,
    model: model.id,
    usage: {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
    stopReason: "stop",
    timestamp: Date.now(),
  };
}

const APIS = {
  "openai-completions": chatApi,
  "openai-responses": responsesApi,
  "anthropic-messages": anthropicApi,
  "google-generative-ai": googleApi,
} as const;

function apiOf(model: Model<Api>, configuration: ProviderModel) {
  return (
    catalogProvider(configuration.catalog)?.pi ??
    APIS[model.api as keyof typeof APIS] ??
    chatApi
  );
}

const PROVIDER_RETRIES = 3;

const NO_API_KEY = "local-no-key";

export function createProviderStream(
  configuration: ProviderModel,
  stored?: RequestReasoning,
  onImageRejected?: () => void,
  onFailure?: (failure: ReplyFailure) => void,
): StreamFn {
  const known = knownRefusals(configuration.ref);
  const quick = stored === QUICK_TASK_REASONING;
  const outputLimit = knownOutputLimit(configuration);
  let imagesNoticed = false;
  const noticeImagesLeftOut = () => {
    if (imagesNoticed) return;
    imagesNoticed = true;
    onImageRejected?.();
  };
  return (requested, context, options) => {
    const output = new AssistantMessageEventStream();
    const reply = replyEvents(output);
    let model = requested;
    let authRetried = false;
    const reasoning = chatReasoning(configuration, requested, stored);
    const start = async () => {
      const refuses = await known;
      const learn = async (refusal: ModelRefusal) => {
        refuses.add(refusal);
        await rememberRefusal(configuration.ref, refusal);
      };
      if (refuses.has(MODEL_REFUSAL.inlineTools))
        model = withoutInlineTools(model);
      const thinkingRefusal = quick
        ? MODEL_REFUSAL.quickThinking
        : MODEL_REFUSAL.thinking;
      const run = async (
        messages: Message[],
        canRetry: boolean,
      ): Promise<EndedReply> => {
        const plain = refuses.has(thinkingRefusal);
        const thinking = plain
          ? undefined
          : requestThinking(configuration, model, reasoning);
        let thinkingFields: string[] = [];
        let response: EndedReply["response"];
        const apiKey = await requestKey(configuration);
        const drops = dropWatch(
          model.api === "anthropic-messages" && !configuration.catalog
            ? anthropicFetch(configuration)
            : undefined,
        );
        const providerOptions = {
          ...options,
          maxTokens: options?.maxTokens ?? outputLimit,
          apiKey: apiKey || NO_API_KEY,
          headers: apiKey
            ? undefined
            : { [providerAuthHeader(configuration.provider)]: null },
          maxRetries: PROVIDER_RETRIES,
          fetch: drops.fetch,
          onResponse: (received: ProviderResponse) => {
            response = { status: received.status, headers: received.headers };
          },
          onPayload: (payload: unknown) => {
            const cached = anchorPromptCache(payload);
            if (plain) return cached;
            const sent = withVisibleThinking(cached, thinking?.visible);
            thinkingFields = thinkingFieldNames(model.api, sent);
            return sent;
          },
        };
        let started = false;
        let pendingStart:
          Extract<AssistantMessageEvent, { type: "start" }> | undefined;
        const events = !thinking
          ? apiOf(model, configuration).stream(
              model as never,
              normalizeContext({ messages }),
              providerOptions,
            )
          : thinking.visible
            ? apiOf(model, configuration).stream(
                thinking.model as never,
                normalizeContext({ messages }),
                { ...providerOptions, ...thinking.visible.options },
              )
            : apiOf(model, configuration).streamSimple(
                thinking.model as never,
                normalizeContext({ messages }),
                { ...providerOptions, reasoning: thinking.level },
              );
        for await (const event of events) {
          if (event.type === "start") {
            pendingStart = event;
            continue;
          }
          const unauthorized = signInUnauthorized(
            event,
            started,
            response,
            configuration,
          );
          if (
            unauthorized &&
            (await retriesUnauthorized(unauthorized, apiKey, authRetried))
          ) {
            authRetried = true;
            return run(messages, canRetry);
          }
          const rejection =
            event.type === "error" && !started && event.reason !== "aborted"
              ? requestRejection(
                  model.api,
                  event.error.errorMessage || "",
                  response?.status,
                )
              : undefined;
          if (
            rejection &&
            canRetry &&
            rejectsField(rejection, [IMAGE_REJECTION])
          ) {
            await learn(MODEL_REFUSAL.images);
            noticeImagesLeftOut();
            return run(withoutImages(messages), false);
          }
          if (
            rejection &&
            model.compat &&
            rejectsField(rejection, [INLINE_TOOLS_REJECTION])
          ) {
            await learn(MODEL_REFUSAL.inlineTools);
            model = withoutInlineTools(model);
            return run(messages, canRetry);
          }
          if (
            rejection &&
            rejectsField(rejection, thinkingFields, FIELD_REJECTION_STATUSES)
          ) {
            await learn(thinkingRefusal);
            return run(messages, canRetry);
          }

          if (pendingStart) {
            reply.push(pendingStart);
            pendingStart = undefined;
          }
          if (event.type === "done" || event.type === "error")
            return {
              ending: event,
              dropped:
                event.type === "error" &&
                event.reason === "error" &&
                drops.dropped(),
              response,
              unreachable: drops.unreachable(),
              errorBody: await drops.errorBody(),
            };
          started = true;
          reply.push(event);
        }
        return {
          ending: {
            type: "error",
            reason: "error",
            error: {
              ...assistantMessage(model),
              stopReason: "error",
              errorMessage:
                "The provider ended the reply without finishing it.",
            },
          },
          dropped: false,
          unreachable: false,
        };
      };
      const images = hasImages(context.messages);
      const attempt = () => {
        if (!images || !refuses.has(MODEL_REFUSAL.images))
          return run(context.messages, images);
        noticeImagesLeftOut();
        return run(withoutImages(context.messages), false);
      };
      let ended = await attempt();
      for (let resend = 1; resend <= REPLY_RETRY.maxRetries; resend++) {
        if (!ended.dropped) break;
        await delay(retryDelayMs(REPLY_RETRY, resend), options?.signal);
        reply.resend();
        ended = await attempt();
      }
      const failure = failedAfterEnd(ended, configuration);
      if (failure) onFailure?.(failure);
      reply.push(ended.ending);
      output.end();
    };
    void start().catch((error) => {
      const failure = failedBeforeRequest(error, configuration);
      if (failure) onFailure?.(failure);
      const message = assistantMessage(model);
      message.content = [...(reply.shown()?.content ?? [])];
      message.stopReason = options?.signal?.aborted ? "aborted" : "error";
      message.errorMessage = errorMessage(error);
      reply.push({
        type: "error",
        reason: message.stopReason,
        error: message,
      });
      output.end();
    });
    return output;
  };
}

function requestKey({ providerId, signIn, apiKey }: ProviderModel) {
  return providerId && signIn
    ? providerRequestKey(providerId, { signIn, apiKey })
    : apiKey;
}

function hasImages(messages: Message[]) {
  return messages.some(
    (message) =>
      Array.isArray(message.content) &&
      message.content.some((part) => part.type === "image"),
  );
}

function anthropicFetch({ provider, baseUrl }: ProviderModel): typeof fetch {
  return (input, init) => {
    const original = new URL(
      input instanceof Request ? input.url : String(input),
    );
    const endpoint = new URL(providerApiUrl(provider, baseUrl, "/messages"));
    endpoint.search = original.search;
    return fetch(
      input instanceof Request ? new Request(endpoint, input) : endpoint,
      init,
    );
  };
}

const INLINE_TOOLS_REJECTION =
  /tool_addition|tool_removal|inline-tools|\bsystem\b.{0,40}(role|message)|(role|message).{0,40}\bsystem\b/i;

const IMAGE_REJECTION =
  /(?:image|non-text|multimodal|image_url|input_image).*?(?:unsupported|not support|unknown|invalid)|(?:unsupported|not support|unknown variant|invalid).*?(?:image|non-text|multimodal)|expected [`']?text/i;

function withoutImages(messages: Message[]): Message[] {
  return [
    ...messages.map((message): Message => {
      if (message.role !== "user" && message.role !== "toolResult")
        return message;
      if (typeof message.content === "string") return message;
      return {
        ...message,
        content: message.content.map((part) =>
          part.type === "image"
            ? {
                type: "text" as const,
                text: IMAGE_OMITTED_NOTE,
              }
            : part,
        ),
      };
    }),
    {
      role: "user",
      timestamp: Date.now(),
      content: internalInstruction(TEXT_ONLY_INSTRUCTION),
    },
  ];
}

export type TextRequestOptions = {
  signal?: AbortSignal;
  reasoning?: RequestReasoning;
  onText?: (delta: string) => void;
  onThinking?: () => void;
  onRestart?: () => void;
};

export async function requestText(
  model: ProviderModel,
  request: { system?: string; prompt: string },
  { signal, reasoning, onText, onThinking, onRestart }: TextRequestOptions = {},
): Promise<{ text: string; usage: Usage }> {
  const events = await createProviderStream(model, reasoning)(
    piModel(model),
    normalizeContext({
      systemPrompt: request.system,
      messages: [
        { role: "user", content: request.prompt, timestamp: Date.now() },
      ],
    }),
    { signal },
  );
  if (onText || onThinking)
    for await (const event of events) {
      if (
        replacesEarlierAttempt(event) ||
        (event.type === "done" && replacesEarlierAttempt(event.message))
      )
        onRestart?.();
      if (event.type === "text_delta") onText?.(event.delta);
      else if (event.type === "thinking_delta") onThinking?.();
    }
  const result = await events.result();
  if (result.stopReason === "error" || result.stopReason === "aborted")
    throw new Error(result.errorMessage || result.stopReason);
  return {
    text: result.content
      .flatMap((part) => (part.type === "text" ? [part.text] : []))
      .join(""),
    usage: result.usage,
  };
}
