import type { SignInId } from "./provider-sign-in";
import type { UploadedAttachmentKind } from "./attachments";
import type { AgentIconId } from "./agent-icon-registry";
import type { ToolGroup } from "./agents";
import type { ContextMenuSettings } from "./context-menu";
import type { PinnedSkills } from "./pinned-skills";
import type { PageTranslateSettings } from "./page-translate/settings";
import type { ModelThinkingLevel, ThinkingLevel } from "@earendil-works/pi-ai";
import type { ReasoningEffort } from "./reasoning";
import type { ChatNoticeKind, RunStopReason } from "./run-stop";
import type { SmartBarSettings } from "./smart-bar";
import type { ColorScheme, ThemeId } from "./theme/themes";
import type { ThinkingSwitch } from "./thinking-switch";
import type { ReplyFailure } from "./reply-failure";
import type { UserErrorCode } from "./user-errors";

import type { ProviderId } from "./providers";

export type ModelConfig = {
  id: string;
  name: string;
  displayName?: string;
  contextLength?: number;
  thinkingLevels?: ThinkingLevel[];
};

export type ProviderModelList = {
  signature: string;
  models: ModelConfig[];
};

export type ReportedLevels = {
  url: string;
  fetchedAt: number;
  failed?: boolean;
  models: Record<string, ModelThinkingLevel[]>;
};

export type ProviderConfig = {
  id?: string;
  type?: ProviderId;
  catalog?: string;
  signIn?: SignInId;
  label?: string;
  apiKey?: string;
  baseUrl?: string;
  models?: ModelConfig[];
  imageModels?: ModelConfig[];
  consent?: ProviderConsent;
  thinkingSwitch?: ThinkingSwitch;
};

type ProviderConsent = { host: string; grantedAt: number };

export type ProviderState = Record<string, ProviderConfig>;

export type { McpServerConfig } from "./mcp";

export type Preferences = {
  selectedModelId?: string;
  selectedAgentId?: string;
  selectedImageModelId?: string;
  colorScheme?: ColorScheme;
  accentColor?: ThemeId;
  autoScroll?: boolean;
  holidayTouches?: boolean;
  autoRetry?: boolean;
  maxToolSteps?: number;
  workingBudgetTokens?: number;
  reasoningEffort?: ReasoningEffort;
  helperModelId?: string;
  smartBar?: SmartBarSettings;
  pinnedSkills?: PinnedSkills;
  contextMenu?: ContextMenuSettings;
  pageTranslate?: PageTranslateSettings;
  tasksPaused?: boolean;
};

export type SyncBackendType = "browser-sync" | "webdav";

type BrowserSyncBackendConfig = {
  id: string;
  type: "browser-sync";
  name: string;
};

export type WebDavSyncBackendConfig = {
  id: string;
  type: "webdav";
  name: string;
  url: string;
  username?: string;
  password?: string;
};

export type SyncBackendConfig =
  BrowserSyncBackendConfig | WebDavSyncBackendConfig;

export type Agent = {
  id: string;
  name: string;
  description?: string;
  icon?: AgentIconId;
  prompt: string;
  toolGroups: ToolGroup[];
  askGroups?: ToolGroup[];
  modelId?: string;
  workspace: boolean;
  builtin?: boolean;
  createdAt: number;
  updatedAt: number;
};

export type AgentWorkspace = {
  agentId: string;
  files: WorkspaceFile[];
  createdAt: number;
  updatedAt: number;
};

export type WorkspaceFileKind = "markdown" | "text";

export type WorkspaceFile = {
  path: string;
  content: string;
  kind: WorkspaceFileKind;
  updatedAt: number;
};

export type Skill = {
  id: string;
  name: string;
  description: string;
  files: SkillFile[];
  builtin?: boolean;
  createdAt?: number;
  updatedAt?: number;
};

export type SkillInvokeMode = "auto" | "manual" | "off";

export type SkillSettings = Record<string, { invoke: SkillInvokeMode }>;

export type PickedSkill = Pick<Skill, "id" | "name" | "description">;

export type SkillMetadata = Record<string, string>;

export type SkillFileKind = "markdown" | "text" | "asset" | "script";

export type SkillFile = {
  path: string;
  content: string;
  kind: SkillFileKind;
  encoding?: "utf-8" | "base64";
  updatedAt?: number;
};

export type LocalExecutionBridgeConfig = {
  id: string;
  name: string;
  description?: string;
  hostName: string;
  hostAddress?: string;
  secret?: string;
  bridgeKey?: string;
  defaultCwd?: string;
  timeoutMs?: number;
  lastTestedAt?: number;
  lastTestError?: string;
  lastTestErrorCode?: UserErrorCode;
  createdAt: number;
  updatedAt: number;
};

export type AttachmentTab = {
  id: number;
  title?: string;
  url?: string;
  favIconUrl?: string;
};

export type UploadedAttachment = {
  id: string;
  name: string;
  type: string;
  size: number;
  kind: UploadedAttachmentKind;
  dataUrl?: string;
  text?: string;
};

type ImageGenerationJobStatus = "running" | "succeeded" | "failed";

export type ImageGenerationJob = {
  id: string;
  chatId: string;
  messageId?: string;
  toolCallId?: string;
  status: ImageGenerationJobStatus;
  prompt: string;
  model?: string;
  size?: string;
  referenceAttachmentIds?: string[];
  result?: Record<string, unknown>;
  error?: string;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
};

export type SelectedElement = {
  success: boolean;
  ref?: string;
  innerText?: string;
  outerHTML?: string;
  tagName?: string;
  path?: string;
  pageUrl?: string;
  value?: string;
  imageSrc?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  imageDataUrl?: string;
};

export type SelectedText = {
  text: string;
  tabId?: number;
  pageTitle?: string;
  pageUrl?: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  createdAt: number;
  parts?: ChatPart[];
  metadata?: Record<string, unknown>;
};

export type TokenUsage = {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  cachedInputTokens?: number;
  cacheWriteTokens?: number;
  reasoningTokens?: number;
  cost?: number;
};

export type RunMetrics = {
  startedAt?: number;
  firstTokenAt?: number;
  endedAt?: number;
  streamEventIndex?: number;
  outputCharacters?: number;
  usage?: TokenUsage;
  modelCalls?: number;
  largestInputTokens?: number;
  stopReason?: RunStopReason;
};

const TOOL_PART_PREFIX = "tool-";

export type ToolPartType = `${typeof TOOL_PART_PREFIX}${string}`;

export function toolPartType(toolName: string): ToolPartType {
  return `${TOOL_PART_PREFIX}${toolName}`;
}

export function isToolPartType(type: string): type is ToolPartType {
  return type.startsWith(TOOL_PART_PREFIX);
}

export function toolNameFromPartType(type: ToolPartType) {
  return type.slice(TOOL_PART_PREFIX.length);
}

export const CHAT_PART_STATE = {
  streaming: "streaming",
  done: "done",
  inputStreaming: "input-streaming",
  inputAvailable: "input-available",
  outputAvailable: "output-available",
  outputError: "output-error",
} as const;

const TOOL_STATE_ORDER: readonly string[] = [
  CHAT_PART_STATE.inputStreaming,
  CHAT_PART_STATE.inputAvailable,
  CHAT_PART_STATE.outputAvailable,
  CHAT_PART_STATE.outputError,
];

export function toolStateRank(state: string | undefined) {
  return state ? TOOL_STATE_ORDER.indexOf(state) + 1 : 0;
}

export type ChatPart = {
  id: string;
  type: "text" | "reasoning" | "summary" | "notice" | ToolPartType;
  text?: string;
  kind?: ChatNoticeKind;
  failure?: ReplyFailure;
  append?: boolean;
  toolName?: string;
  state?:
    | (typeof CHAT_PART_STATE)["streaming"]
    | (typeof CHAT_PART_STATE)["done"]
    | (typeof CHAT_PART_STATE)["inputStreaming"]
    | (typeof CHAT_PART_STATE)["inputAvailable"]
    | (typeof CHAT_PART_STATE)["outputAvailable"]
    | (typeof CHAT_PART_STATE)["outputError"];
  input?: unknown;
  rawInput?: unknown;
  output?: unknown;
  result?: ToolModelResult;
  step?: string;
  signature?: string;
  redacted?: boolean;
  namespace?: string;
  error?: string;
};

export type AssistantStepReplay = {
  provider?: string;
  api?: string;
  model?: string;
  thinkingLevel?: string;
};

export type AssistantReplay = {
  provider: string;
  api: string;
  model: string;
  steps?: Record<string, AssistantStepReplay>;
};

export type ToolModelResult = {
  text: string;
  image?: boolean;
  artifact?: string;
};

export type { Chat, ChatContent, ChatMeta, ChatSummary } from "./chat-types";

export type ChatSource = {
  id: string;
  kind: "page" | "search" | "file" | "image" | "skill" | "tool";
  title: string;
  url?: string;
  aliases?: string[];
  tabId?: number;
  snippet?: string;
  createdAt: number;
};

export type ChatTab = {
  id: string;
  chatId: string;
  title: string;
  active?: boolean;
};

export const AI_STREAM_PORT_NAME = "ai-stream";

export const AI_STREAM_REQUEST_TYPE = {
  abort: "abort",
  answerQuestion: "answerQuestion",
  queueMessage: "queueMessage",
  deleteQueuedMessage: "deleteQueuedMessage",
  attachStream: "attachStream",
  sendMessages: "sendMessages",
  generateTitle: "generateTitle",
} as const;

export const AI_TEXT_CHUNK_TYPE = {
  textStart: "text-start",
  textDelta: "text-delta",
  textEnd: "text-end",
  textNoteStart: "text-note-start",
  textNoteDelta: "text-note-delta",
  textNoteEnd: "text-note-end",
  partReplay: "part-replay",
  contextSummary: "context-summary",
  discardParts: "discard-parts",
} as const;

export type SendMessagesBody = {
  agentId?: string;
  modelId?: string;
  language?: string;
  uploadedAttachments?: UploadedAttachment[];
  subAgent?: boolean;
};

export type AiStreamRequest =
  | { type: "abort" }
  | {
      type: "answerQuestion";
      toolCallId: string;
      answers: QuestionToolAnswer[];
    }
  | { type: "queueMessage"; id: string; content: string }
  | { type: "deleteQueuedMessage"; id: string }
  | {
      type: "attachStream";
      chatId: string;
      messageId: string;
      afterSequence?: number;
    }
  | {
      type: "sendMessages";
      chatId: string;
      trigger?: string;
      messageId?: string;
      messages: ChatMessage[];
      body: SendMessagesBody;
    }
  | {
      type: "generateTitle";
      modelId?: string;
      message: string;
      metadata?: Record<string, unknown>;
    };

export type SendMessagesRequest = Extract<
  AiStreamRequest,
  { type: (typeof AI_STREAM_REQUEST_TYPE)["sendMessages"] }
>;

export type GenerateTitleRequest = Extract<
  AiStreamRequest,
  { type: (typeof AI_STREAM_REQUEST_TYPE)["generateTitle"] }
>;

export type MessageReplay = {
  messageId: string;
  modelText?: string;
  assistant?: {
    provider: string;
    api: string;
    model: string;
    step?: string;
    thinkingLevel?: string;
  };
};

export type AiStreamResponse = (
  | { type: "chunk"; chunk: unknown }
  | { type: "metrics"; metrics: Partial<RunMetrics> }
  | ({ type: "messageReplay" } & MessageReplay)
  | {
      type: "queuedMessages";
      messages: Array<{ id: string; content: string; createdAt: number }>;
      assistantMessageId: string;
      createdAt: number;
    }
  | { type: "end"; stopReason?: RunStopReason }
  | { type: "notRunning" }
  | { type: "error"; error: string; failure?: ReplyFailure }
  | { type: "title"; title: string }
) & { sequence?: number };

type QuestionToolOption = {
  label: string;
  description?: string;
};

export type QuestionToolQuestion = {
  question: string;
  options: QuestionToolOption[];
  multiple?: boolean;
  custom?: boolean;
  confirmSubmit?: string;
};

export type QuestionToolAnswer = {
  question: string;
  answers: string[];
  customAnswer?: string;
};
