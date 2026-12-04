import { hasToolGroup, resolveAgent } from "../shared/agents";
import { mayActHere, type AgentActApprovals } from "../shared/tasks/approval";
import { clampMaxToolSteps } from "../shared/config";
import { getMessages } from "../shared/i18n";
import { currentTimeNote } from "../shared/local-time";
import { respondWith } from "../shared/runtime-messages";
import { DESCRIBE_RUN } from "../shared/run-description";
import {
  isLocalExecutionBridgeTested,
  normalizeLocalExecutionBridges,
} from "../shared/local-execution-bridges";
import {
  availableSkills,
  listedSkills,
  resolveSkillCatalog,
} from "../shared/skill-catalog";
import { storage } from "../shared/storage";
import type { Agent, ChatMessage, UploadedAttachment } from "../shared/types";
import { workspaceForAgent } from "../shared/workspace-storage";
import { resolveHelperModel, resolveModel } from "./model-resolver";
import { runPiAgent, type RunSetup } from "./pi-runtime";
import {
  createRunTab,
  handedRunTab,
  startRunTab,
  whileWorking,
  workingTabNote,
  type RunTab,
} from "./run-tab";
import type { StreamSession } from "./stream-sessions";
import { createSystemPrompt } from "./system-prompt";
import { withTurnContext } from "./turn-context";
import { createToolSet } from "./tools/registry";
import { skillCheckOf } from "../shared/teach/check";
import { refuseRecordingTab } from "./teach/guard";
import type {
  SkillCheckRun,
  ToolDefinition,
  UnattendedRun,
} from "./tools/types";

export type UnattendedRequest = Omit<UnattendedRun, "readOnly"> & {
  readOnly?: boolean;
};

type RunRequest = {
  agentId?: string;
  modelId?: string;
  attachments?: UploadedAttachment[];
  depth?: number;
  parentChatId?: string;
  tabId?: number;
  unattended?: UnattendedRequest;
  skillCheck?: SkillCheckRun;
};

function unattendedRun(
  request: UnattendedRequest | undefined,
  agent: Agent,
  approvals: AgentActApprovals,
): UnattendedRun | undefined {
  if (!request) return undefined;
  return {
    ...request,
    readOnly: request.readOnly === true || !mayActHere(agent, approvals),
  };
}

async function runSetup(request: RunRequest, store: boolean, tab: RunTab) {
  const [
    agents,
    preferences,
    providers,
    userSkills,
    skillSettings,
    mcpServers,
    bridges,
    approvals,
  ] = await Promise.all([
    storage.agents.get(),
    storage.preferences.get(),
    storage.provider.get(),
    storage.skills.get(),
    storage.skillSettings.get(),
    storage.mcpServers.get(),
    storage.localExecutionBridges.get(),
    storage.agentActApprovals.get(),
  ]);
  const depth = request.depth || 0;
  const resolved = resolveAgent(agents, request.agentId);
  const agent: Agent =
    depth > 0
      ? {
          ...resolved,
          toolGroups: resolved.toolGroups.filter(
            (group) => group !== "subAgents",
          ),
        }
      : resolved;
  const catalog = resolveSkillCatalog(userSkills, skillSettings);
  const skills = availableSkills(catalog);
  const listed = hasToolGroup(agent, "skills") ? listedSkills(catalog) : [];
  const workspace = agent.workspace
    ? await workspaceForAgent(agent, store)
    : undefined;
  const setup: RunSetup = {
    agent,
    skills,
    workspace,
    attachments: request.attachments || [],
    mcpServers: hasToolGroup(agent, "mcp") ? mcpServers : [],
    preferences,
    providers,
    depth,
    parentChatId: request.parentChatId,
    tab,
    unattended: unattendedRun(request.unattended, resolved, approvals),
    ...(request.skillCheck ? { skillCheck: request.skillCheck } : {}),
  };
  const tested = normalizeLocalExecutionBridges(bridges).filter(
    isLocalExecutionBridgeTested,
  ).length;
  const maxToolSteps = clampMaxToolSteps(preferences.maxToolSteps);
  return {
    agent,
    setup,
    system: createSystemPrompt({
      agent,
      skills: listed,
      workspace,
      bridges: tested,
      maxToolSteps,
    }),
    maxToolSteps,
  };
}

async function prepareRun(request: RunRequest, tab: RunTab) {
  const prepared = await runSetup(request, true, tab);
  const model = await resolveModel(prepared.agent.modelId, request.modelId);
  const helperModel = await resolveHelperModel(
    prepared.setup.preferences.helperModelId,
    model,
  );
  return { ...prepared, model, helperModel };
}

export async function runChat(
  session: StreamSession,
  request: RunRequest & {
    messages: ChatMessage[];
    messageId?: string;
    language?: string;
  },
) {
  const { tab, start, earlier } = request.unattended
    ? await handedRunTab(session.chatId, request.tabId)
    : await startRunTab(session.chatId, request.messages.at(-1), request.tabId);
  await refuseRecordingTab(start?.id);
  const skillCheck = skillCheckOf(request.messages.at(-1));
  const prepared = await prepareRun(
    skillCheck
      ? {
          ...request,
          skillCheck: { ...skillCheck, confirmedSubmits: new Set() },
        }
      : request,
    tab,
  );
  session.abortController.signal.throwIfAborted();
  const usesPages =
    hasToolGroup(prepared.agent, "pages") ||
    hasToolGroup(prepared.agent, "browser");
  await whileWorking(tab, () =>
    runPiAgent({
      session,
      model: prepared.model,
      helperModel: prepared.helperModel,
      system: prepared.system,
      messages: withTurnContext(request.messages, [
        usesPages && workingTabNote(start, earlier),
        currentTimeNote(),
      ]),
      setup: prepared.setup,
      maxToolSteps: prepared.maxToolSteps,
      messageId: request.messageId,
      attachmentRetryNotice: getMessages(request.language).sidepanel
        .attachmentsUnsupportedRetry,
    }),
  );
  return prepared;
}

export async function describeRun(agentId: string | undefined) {
  const prepared = await runSetup({ agentId }, false, createRunTab(""));
  const toolSet = createToolSet(prepared.setup);
  const schema = (tool: ToolDefinition) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  });
  return {
    system: prepared.system,
    tools: toolSet.declared().map(schema),
    onDemandTools: toolSet.onDemand.map(schema),
  };
}

export function handleDescribeRunMessage(
  message: unknown,
  sendResponse: (response: unknown) => void,
) {
  const request = (message || {}) as { type?: string; agentId?: string };
  if (request.type !== DESCRIBE_RUN) return false;
  return respondWith(describeRun(request.agentId), sendResponse);
}
