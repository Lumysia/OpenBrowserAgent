import type {
  Api,
  Model,
  ModelThinkingLevel,
  OpenAICompletionsCompat,
  ThinkingLevel,
} from "@earendil-works/pi-ai";
import { getSupportedThinkingLevels } from "@earendil-works/pi-ai/models";
import { isLocalEndpoint } from "../shared/provider-consent";
import {
  QUICK_TASK_REASONING,
  REASONING_DEFAULT,
  type RequestReasoning,
} from "../shared/reasoning";
import {
  THINKING_SWITCH,
  type ThinkingSwitch,
} from "../shared/thinking-switch";
import { providerType, type ProviderId } from "../shared/providers";
import { recordOf } from "../shared/values";
import { knownModel } from "./model-catalog";
import { statedLevels, withStatedLevels } from "./thinking-levels";

type RequestModel = {
  provider: ProviderId;
  catalog?: string;
  baseUrl: string;
  modelName: string;
  thinkingSwitch?: ThinkingSwitch;
  thinkingLevels?: readonly ThinkingLevel[];
  reportedLevels?: readonly ModelThinkingLevel[];
};

export type RequestThinking =
  | { model: Model<Api>; level?: ThinkingLevel; visible?: undefined }
  | { model: Model<Api>; visible: VisibleThinking; level?: undefined };

type VisibleThinking = {
  options: { thinking?: { enabled: true } };
  summary: boolean;
};

const THINKING_COMPAT_KEYS = [
  "thinkingFormat",
  "supportsReasoningEffort",
  "chatTemplateKwargs",
  "forceAdaptiveThinking",
  "supportsMidConvoEffort",
  "thinkingConfig",
] as const;

export function withoutThinkingCompat(compat: unknown) {
  return Object.fromEntries(
    Object.entries(recordOf(compat)).filter(
      ([key]) => !THINKING_COMPAT_KEYS.some((thinking) => thinking === key),
    ),
  );
}

const CHAT_TEMPLATE_COMPAT = {
  thinkingFormat: "chat-template",
  chatTemplateKwargs: { enable_thinking: { $var: "thinking.enabled" } },
} satisfies OpenAICompletionsCompat;

const CHOSEN_EFFORT_COMPAT = { supportsReasoningEffort: true } as const;

const EFFORT_NONE = {
  reasoning: true,
  thinkingLevelMap: { off: "none" },
  compat: { thinkingFormat: "openai", supportsReasoningEffort: true },
} as const;

const ENCRYPTED_REASONING = "reasoning.encrypted_content";

const CONFIGURATION_UPDATE = "configuration_update";

function lowestLevel(model: Model<Api>): ThinkingLevel | undefined {
  const level = getSupportedThinkingLevels(model)[0];
  return level === "off" ? undefined : level;
}

function withCompat(model: Model<Api>, compat: object): Model<Api> {
  return { ...model, compat: { ...model.compat, ...compat } } as Model<Api>;
}

function fromCatalog(
  model: Model<Api>,
  known: Model<Api>,
  levels: boolean,
): Model<Api> {
  const knownCompat = (known.compat || {}) as Record<string, unknown>;
  const compat: Record<string, unknown> =
    known.api === model.api
      ? Object.fromEntries(
          THINKING_COMPAT_KEYS.filter((key) => key in knownCompat).map(
            (key) => [key, knownCompat[key]],
          ),
        )
      : {};
  return withCompat(
    {
      ...model,
      reasoning: known.reasoning,
      ...(levels ? { thinkingLevelMap: known.thinkingLevelMap } : {}),
    },
    compat,
  );
}

function lowest(model: Model<Api>): RequestThinking {
  return { model, level: lowestLevel(model) };
}

function chatTemplate(model: Model<Api>): RequestThinking {
  return {
    model: withCompat({ ...model, reasoning: true }, CHAT_TEMPLATE_COMPAT),
  };
}

function effortNone(model: Model<Api>): RequestThinking {
  return {
    model: withCompat(
      {
        ...model,
        reasoning: EFFORT_NONE.reasoning,
        thinkingLevelMap: EFFORT_NONE.thinkingLevelMap,
      },
      EFFORT_NONE.compat,
    ),
  };
}

function acceptingEffort(config: RequestModel, model: Model<Api>): Model<Api> {
  return model.api === "openai-completions" && !config.catalog
    ? withCompat(model, CHOSEN_EFFORT_COMPAT)
    : model;
}

function describedModel(
  config: RequestModel,
  model: Model<Api>,
): Model<Api> | undefined {
  const known = knownModel(config);
  const base = known ? fromCatalog(model, known, true) : undefined;
  const reported = config.reportedLevels;
  return reported?.length
    ? withStatedLevels(base ?? acceptingEffort(config, model), reported)
    : base;
}

function quickThinking(
  config: RequestModel,
  model: Model<Api>,
): RequestThinking | undefined {
  const described = describedModel(config, model);
  const type = providerType(config.provider);
  if (model.api !== "openai-completions")
    return described ? lowest(described) : undefined;
  switch (config.thinkingSwitch || THINKING_SWITCH.auto) {
    case THINKING_SWITCH.none:
      return undefined;
    case THINKING_SWITCH.chatTemplate:
      return chatTemplate(model);
    case THINKING_SWITCH.reasoningEffort:
      return described ? lowest(described) : effortNone(model);
    default:
      if (described) return lowest(described);
      if (type.quickReasoningEffort) return effortNone(model);
      if (isLocalEndpoint(config.baseUrl)) return chatTemplate(model);
      return undefined;
  }
}

function visibleThinking(model: Model<Api>): VisibleThinking {
  const reasons = !!model.reasoning;
  return {
    options:
      reasons && model.api === "google-generative-ai"
        ? { thinking: { enabled: true } }
        : {},
    summary: reasons && model.api === "openai-responses",
  };
}

export function requestThinking(
  config: RequestModel,
  model: Model<Api>,
  reasoning: RequestReasoning | undefined,
): RequestThinking | undefined {
  if (reasoning === QUICK_TASK_REASONING) return quickThinking(config, model);
  const known = knownModel(config);
  const effort =
    reasoning && reasoning !== REASONING_DEFAULT ? reasoning : undefined;
  if (model.api === "openai-completions" && !effort) return undefined;
  const base = known
    ? fromCatalog(model, known, !!effort)
    : effort
      ? acceptingEffort(config, model)
      : model;
  if (effort)
    return {
      model: withStatedLevels(base, statedLevels(config)),
      level: effort,
    };
  return { model: base, visible: visibleThinking(base) };
}

export function withVisibleThinking(
  payload: unknown,
  visible: VisibleThinking | undefined,
) {
  if (!visible?.summary || !payload || typeof payload !== "object")
    return payload;
  const request = payload as {
    reasoning?: { effort?: string; summary?: string };
    include?: string[];
  };
  if (request.reasoning?.effort === "none") return payload;
  return {
    ...request,
    reasoning: {
      ...request.reasoning,
      summary: request.reasoning?.summary ?? "auto",
    },
    include: [...new Set([...(request.include || []), ENCRYPTED_REASONING])],
  };
}

const THINKING_FIELDS: Partial<Record<Api, string[][]>> = {
  "openai-completions": [
    ["reasoning_effort"],
    ["reasoning"],
    ["thinking"],
    ["enable_thinking"],
    ["chat_template_kwargs"],
  ],
  "openai-responses": [["reasoning"], ["include"]],
  "anthropic-messages": [["thinking"], ["output_config"]],
  "google-generative-ai": [["config", "thinkingConfig"]],
};

function at(payload: unknown, path: string[]) {
  return path.reduce<unknown>(
    (value, key) =>
      value && typeof value === "object"
        ? (value as Record<string, unknown>)[key]
        : undefined,
    payload,
  );
}

function nestedNames(value: unknown): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.entries(value).flatMap(([key, inner]) => [
    ...(/[_-]|[a-z][A-Z]/.test(key) ? [key] : []),
    ...nestedNames(inner),
  ]);
}

function sendsConfigurationUpdate(api: Api, payload: unknown) {
  const input = api === "openai-responses" && at(payload, ["input"]);
  return (
    Array.isArray(input) &&
    input.some((item) => at(item, ["type"]) === CONFIGURATION_UPDATE)
  );
}

export function thinkingFieldNames(api: Api, payload: unknown): string[] {
  const fields = (THINKING_FIELDS[api] || []).flatMap((path) => {
    const value = at(payload, path);
    return value === undefined
      ? []
      : [path[path.length - 1], ...nestedNames(value)];
  });
  return sendsConfigurationUpdate(api, payload)
    ? [...fields, CONFIGURATION_UPDATE]
    : fields;
}
