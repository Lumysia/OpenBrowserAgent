import type { PageGuard } from "../tasks/page-guard";
import type { ToolGroup } from "../../shared/agents";
import type {
  Agent,
  AgentWorkspace,
  ChatSource,
  McpServerConfig,
  Preferences,
  ProviderState,
  Skill,
  UploadedAttachment,
} from "../../shared/types";
import type { ContextLimits } from "../context/policy";
import type { RunTab } from "../run-tab";
import type { UsageMetrics } from "../run-usage";
import type { StreamSession } from "../stream-sessions";

type VisionImage = { dataUrl: string; type?: string };

export type SourceInput = Omit<ChatSource, "id" | "createdAt">;

export type ToolResult = {
  text: string;
  details?: Record<string, unknown>;
  sources?: SourceInput[];
  image?: VisionImage;
  isError?: boolean;
};

export type UnattendedRun = {
  readOnly: boolean;
  page?: PageGuard;
  needsUser(question: string): void;
  report?(outcome: TaskOutcome): void;
};

export type TryRun = { skillId: string; confirmedSubmits: Set<string> };

export type TaskOutcome = {
  outcome: "report" | "nothing" | "met" | "notMet";
  summary: string;
};

export type RunContext = {
  chatId: string;
  agent: Agent;
  skills: Skill[];
  workspace?: AgentWorkspace;
  attachments: UploadedAttachment[];
  mcpServers: McpServerConfig[];
  preferences: Preferences;
  providers: ProviderState;
  session: StreamSession;
  depth: number;
  parentChatId?: string;
  tab: RunTab;
  unattended?: UnattendedRun;
  tryRun?: TryRun;
  storeArtifact(label: string, text: string): Promise<string>;
  readArtifact(
    handle: string,
  ): Promise<{ label: string; text: string } | undefined>;
  onEnd(cleanup: () => unknown): void;
  addUsage(metrics: UsageMetrics): void;
  helperInputChars: number;
  limits: ContextLimits;
  visited: { current: ChatSource[] };
  askHelper(
    system: string,
    prompt: string,
    signal?: AbortSignal,
  ): Promise<string>;
};

export type ToolSetup = Pick<
  RunContext,
  | "agent"
  | "mcpServers"
  | "preferences"
  | "providers"
  | "depth"
  | "workspace"
  | "unattended"
>;

export function ownerChat(run: Pick<RunContext, "chatId" | "parentChatId">) {
  return run.parentChatId || run.chatId;
}

export type ToolContext = {
  run: RunContext;
  toolCallId: string;
  messageId?: string;
  signal?: AbortSignal;
  progress(details: Record<string, unknown>): void;
};

type JsonSchema = Record<string, unknown>;

export const TOOL_EFFECT = { read: "read", act: "act" } as const;
export type ToolEffect = (typeof TOOL_EFFECT)[keyof typeof TOOL_EFFECT];

export type ToolEffects =
  | ToolEffect
  | { byAction: Record<string, ToolEffect> }
  | { byRun: { readOnlyNote: string } };

export function mayChange(run: Pick<RunContext, "unattended">) {
  return !run.unattended?.readOnly;
}

export type ToolDefinition = {
  name: string;
  group?: ToolGroup;
  deferrable?: boolean;
  summary: string;
  description: string;
  parameters: JsonSchema;
  effects: ToolEffects;
  readOnly?: boolean;
  boundedOutput?: boolean;
  parallel?: boolean;
  compactArgs?: boolean;
  timeoutMs?: number;
  available?(setup: ToolSetup): boolean;
  execute(
    input: Record<string, unknown>,
    context: ToolContext,
  ): Promise<ToolResult>;
};

export function ok(
  text: string,
  details?: Record<string, unknown>,
): ToolResult {
  return { text, details };
}

export function fail(
  text: string,
  details?: Record<string, unknown>,
): ToolResult {
  return { text, details: { ...details, error: text }, isError: true };
}

export function json(value: Record<string, unknown>): ToolResult {
  const error = typeof value.error === "string" ? value.error : undefined;
  return {
    text: JSON.stringify(value),
    details: value,
    isError: !!error || value.success === false,
  };
}

export function schema(
  properties: Record<string, unknown>,
  required: string[] = [],
): JsonSchema {
  return { type: "object", properties, required };
}
