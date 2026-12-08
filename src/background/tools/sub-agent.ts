import { trimmedString } from "../../shared/values";
import {
  inheritApproval,
  normalizeAgents,
  resolveAgent,
} from "../../shared/agents";
import { storage } from "../../shared/storage";
import { TOOL_NAME } from "../../shared/tool-names";
import { runSubAgentChat } from "../sub-agent-run";
import { fail, schema, type ToolDefinition } from "./types";

export const subAgentTool: ToolDefinition = {
  name: TOOL_NAME.subAgent,
  effects: "read",
  group: "subAgents",
  parallel: true,
  available: (run) => run.depth === 0,
  summary: "Delegate a self-contained task to a sub-agent",
  description:
    "Give a self-contained task to a sub-agent that works in its own chat (with its own context) and returns its answer. Write the task with all details it needs; it cannot see this chat, but it can read stored outputs (art-…) you name. Several sub-agents run in parallel when called in the same turn. Each one is a full run with its own cost, so use it for work that is independent or would fill your context, not for what one or two calls can do.",
  parameters: schema(
    {
      task: { type: "string" },
      agent: {
        type: "string",
        description: "Agent name or id. Defaults to the current agent.",
      },
      title: { type: "string", description: "Short title for its chat." },
    },
    ["task"],
  ),
  async execute(input, { run, toolCallId, messageId, signal, progress }) {
    const task = trimmedString(input.task);
    if (!task) return fail("task is required.");
    const agents = normalizeAgents(await storage.agents.get());
    const wanted = trimmedString(input.agent).toLowerCase();
    const chosen = wanted
      ? agents.find(
          (item) => item.id === wanted || item.name.toLowerCase() === wanted,
        )
      : resolveAgent(agents, run.agent.id);
    const agent = chosen && inheritApproval(chosen, run.agent);
    if (!agent)
      return fail(
        `No agent "${input.agent}". Agents: ${agents.map((item) => item.name).join(", ")}.`,
      );
    const title = (
      trimmedString(input.title) || task.replace(/\s+/g, " ")
    ).slice(0, 80);
    const details = {
      state: "running",
      title,
      agentId: agent.id,
      agentName: agent.name,
      task,
    };
    let childChatId = "";
    const result = await runSubAgentChat({
      agent,
      task,
      title,
      parent: {
        chatId: run.chatId,
        messageId,
        toolCallId,
        tabId: run.tab.id,
      },
      unattended: run.unattended && {
        readOnly: run.unattended.readOnly,
        ...(run.unattended.page ? { page: run.unattended.page } : {}),
        needsUser: run.unattended.needsUser,
      },
      onStart: (chatId) => {
        childChatId = chatId;
        progress({ ...details, childChatId });
      },
      onProgress: (items) =>
        progress({ ...details, childChatId, progress: items }),
      signal,
    });
    if (result.usage) run.addUsage(result.usage);
    signal?.throwIfAborted();
    const finished = {
      ...details,
      state: result.error ? "failed" : "completed",
      childChatId: result.chatId,
    };
    if (result.error && !result.answer)
      return fail(`Sub-agent "${title}" failed: ${result.error}`, finished);
    return {
      text: `Sub-agent "${title}" (${agent.name}) ${result.error ? `stopped: ${result.error}` : "finished"}.\n${result.answer || "(no answer)"}`,
      details: finished,
      sources: result.visited,
    };
  },
};
