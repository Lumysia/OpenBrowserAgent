import { AGENT_MESSAGE } from "../../../packages/local-execution-bridge/bin/runtime/agent-protocol.mjs";
import { indexedDbArtifacts } from "../../shared/artifacts";
import { errorMessage } from "../../shared/error-message";
import type { OutsideAgent } from "../../shared/outside-agents";
import { RUN_STOP_REASON } from "../../shared/run-stop";
import { storage } from "../../shared/storage";
import { CHAT_PART_STATE, type Chat } from "../../shared/types";
import { recordOf, trimmedString } from "../../shared/values";
import { recordChatRun } from "../chat-recorder";
import { clampWorkingBudget } from "../../shared/config";
import { contextLimits, CONTEXT_POLICY } from "../context/policy";
import { createToolOutputs } from "../context/tool-outputs";
import { createRunTab } from "../run-tab";
import { toolPartEvent } from "../tool-part-event";
import { postToSession } from "../stream-sessions";
import { runTool } from "../tools/run-tool";
import type { RunContext, ToolDefinition } from "../tools/types";
import {
  mcpTool,
  outsideInstructions,
  outsideToolSetup,
  outsideTools,
  outsideRunAgent,
  outsideUnattended,
} from "./tools";

export const OUTSIDE_STOPPED_TEXT =
  "The user stopped you in the browser. Ask them before trying again.";
export const OUTSIDE_REVOKED_TEXT =
  "This agent was turned off in OpenBrowserAgent (Settings → Local agents).";
const UNKNOWN_AGENT_TEXT =
  "OpenBrowserAgent doesn't know this agent. Ask the user to connect it in OpenBrowserAgent → Settings → Local agents.";

type Send = (message: Record<string, unknown>) => void;

type SessionChat = {
  chatId: string;
  run: RunContext;
  outputs: ReturnType<typeof createToolOutputs>;
  finish(stopped: boolean): Promise<Chat>;
  endings: Array<() => unknown>;
};

type OutsideSession = {
  connection: string;
  entry: OutsideAgent;
  title: string;
  chat?: Promise<SessionChat>;
  stopped?: string;
  acting: Promise<unknown>;
  calls: Map<string, AbortController>;
};

const sessions = new Map<string, OutsideSession>();

export function outsideSessions() {
  return [...sessions.values()];
}

async function toolSetupFor(entry: OutsideAgent) {
  const [preferences, providers] = await Promise.all([
    storage.preferences.get(),
    storage.provider.get(),
  ]);
  return outsideToolSetup(entry, preferences, providers);
}

export async function sessionTools(entry: OutsideAgent) {
  const tools = outsideTools(await toolSetupFor(entry));
  return {
    tools: tools.map(mcpTool),
    instructions: outsideInstructions(tools),
  };
}

export async function openSession(
  message: Record<string, unknown>,
  entries: OutsideAgent[],
  send: Send,
) {
  const connection = trimmedString(message.connection);
  const entry = entries.find(
    (item) =>
      item.token === message.token && item.id === trimmedString(message.agent),
  );
  if (!entry) {
    send({ type: AGENT_MESSAGE.reject, connection, error: UNKNOWN_AGENT_TEXT });
    return;
  }
  sessions.set(connection, {
    connection,
    entry,
    title: sessionTitle(entry, trimmedString(message.cwd)),
    acting: Promise.resolve(),
    calls: new Map(),
  });
  send({
    type: AGENT_MESSAGE.accept,
    connection,
    ...(await sessionTools(entry)),
  });
}

export async function refreshSessions(entries: OutsideAgent[], send: Send) {
  for (const session of sessions.values()) {
    const entry = entries.find((item) => item.id === session.entry.id);
    if (!entry || entry.token !== session.entry.token) {
      await endSession(session.connection, send, OUTSIDE_REVOKED_TEXT);
      continue;
    }
    if (JSON.stringify(entry) === JSON.stringify(session.entry)) continue;
    session.entry = entry;
    const chat = await session.chat;
    if (chat) {
      chat.run.agent = outsideRunAgent(entry);
      chat.run.unattended = outsideUnattended(entry);
    }
    send({
      type: AGENT_MESSAGE.tools,
      connection: session.connection,
      ...(await sessionTools(entry)),
    });
  }
}

export async function callSessionTool(
  message: Record<string, unknown>,
  send: Send,
) {
  const connection = trimmedString(message.connection);
  const id = String(message.id ?? "");
  const reply = (content: unknown[], isError = false) =>
    send({ type: AGENT_MESSAGE.result, connection, id, content, isError });
  const session = sessions.get(connection);
  if (!session) return reply([text(OUTSIDE_REVOKED_TEXT)], true);
  if (session.stopped) return reply([text(session.stopped)], true);
  const name = trimmedString(message.name);
  const tool = outsideTools(await toolSetupFor(session.entry)).find(
    (candidate) => candidate.name === name,
  );
  if (!tool)
    return reply(
      [
        text(
          `${name || "This tool"} is not available to this agent. Its access in OpenBrowserAgent may be read only; use tools/list for what it can use now.`,
        ),
      ],
      true,
    );
  const controller = new AbortController();
  session.calls.set(id, controller);
  try {
    const chat = await (session.chat ??= startChat(session, send));
    const work = () =>
      runOutsideTool(chat, tool, recordOf(message.arguments), controller);
    const sequential = !tool.readOnly && !tool.parallel;
    const run = sequential ? session.acting.then(work, work) : work();
    if (sequential) session.acting = run.catch(() => undefined);
    const result = await run;
    reply(result.content, result.isError);
  } catch (error) {
    reply([text(session.stopped || errorMessage(error))], true);
  } finally {
    session.calls.delete(id);
  }
}

export function cancelSessionCall(message: Record<string, unknown>) {
  sessions
    .get(trimmedString(message.connection))
    ?.calls.get(String(message.id ?? ""))
    ?.abort();
}

export async function endSession(
  connection: string,
  send: Send,
  error?: string,
) {
  const session = sessions.get(connection);
  if (!session) return;
  sessions.delete(connection);
  session.stopped ??= error;
  session.calls.forEach((controller) => controller.abort());
  if (error) send({ type: AGENT_MESSAGE.close, connection, error });
  const chat = await session.chat?.catch(() => undefined);
  if (chat) await chat.finish(!!error);
}

export function endAllSessions(send: Send) {
  return Promise.all(
    [...sessions.keys()].map((connection) => endSession(connection, send)),
  );
}

async function startChat(
  session: OutsideSession,
  send: Send,
): Promise<SessionChat> {
  const now = Date.now();
  const assistantId = crypto.randomUUID();
  const chatId = crypto.randomUUID();
  const recorder = await recordChatRun(
    {
      id: chatId,
      title: session.title,
      kind: "outside",
      messages: [
        {
          id: assistantId,
          role: "assistant",
          content: "",
          parts: [],
          createdAt: now,
          metadata: { runMetrics: { startedAt: now, streamEventIndex: 0 } },
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    assistantId,
  );
  const setup = await toolSetupFor(session.entry);
  const limits = contextLimits(
    CONTEXT_POLICY.defaultContextWindow,
    clampWorkingBudget(setup.preferences.workingBudgetTokens),
  );
  const outputs = createToolOutputs(chatId, indexedDbArtifacts, limits);
  const endings: Array<() => unknown> = [];
  const run: RunContext = {
    ...setup,
    chatId,
    skills: [],
    attachments: [],
    session: recorder.session,
    tab: createRunTab(chatId),
    storeArtifact: outputs.store,
    readArtifact: (handle) => indexedDbArtifacts.get(chatId, handle),
    onEnd: (cleanup) => void endings.push(cleanup),
    addUsage: () => undefined,
    helperInputChars: 0,
    limits,
    visited: { current: [] },
    askHelper: () =>
      Promise.reject(new Error("This tool is not available to local agents.")),
  };
  recorder.session.abortController.signal.addEventListener(
    "abort",
    () => void endSession(session.connection, send, OUTSIDE_STOPPED_TEXT),
    { once: true },
  );
  return {
    chatId,
    run,
    outputs,
    endings,
    async finish(stopped) {
      await Promise.allSettled(endings.map(async (cleanup) => cleanup()));
      return recorder.finish(
        stopped ? { stopReason: RUN_STOP_REASON.aborted } : {},
      );
    },
  };
}

async function runOutsideTool(
  chat: SessionChat,
  tool: ToolDefinition,
  input: Record<string, unknown>,
  controller: AbortController,
) {
  const toolCallId = crypto.randomUUID();
  const post = (
    state: Parameters<typeof toolPartEvent>[0]["state"],
    output?: Record<string, unknown>,
    result?: { text: string; image?: boolean; artifact?: string },
  ) =>
    postToSession(
      chat.run.session,
      toolPartEvent({
        toolName: tool.name,
        toolCallId,
        state,
        input,
        output,
        result,
      }),
    );
  post(CHAT_PART_STATE.inputAvailable);
  const outcome = await runTool(tool, input, {
    run: chat.run,
    toolCallId,
    signal: controller.signal,
    progress: (details) => post(CHAT_PART_STATE.inputAvailable, details),
  });
  const accepted = await chat.outputs.accept({
    toolCallId,
    toolName: tool.name,
    input,
    text: outcome.text,
    repeatable: !!tool.readOnly && !outcome.isError,
    bounded: !!tool.boundedOutput,
  });
  post(
    outcome.isError
      ? CHAT_PART_STATE.outputError
      : CHAT_PART_STATE.outputAvailable,
    outcome.output,
    {
      text: accepted.text,
      ...(outcome.image ? { image: true } : {}),
      ...(accepted.artifact ? { artifact: accepted.artifact } : {}),
    },
  );
  return {
    isError: outcome.isError,
    content: [
      text(accepted.text),
      ...(outcome.image ? [imageContent(outcome.image)] : []),
    ],
  };
}

function text(value: string) {
  return { type: "text", text: value };
}

function imageContent(image: { dataUrl: string; type?: string }) {
  const [header, data = ""] = image.dataUrl.split(",", 2);
  const mimeType =
    image.type || header.match(/^data:([^;,]+)/)?.[1] || "image/png";
  return { type: "image", data, mimeType };
}

function sessionTitle(entry: OutsideAgent, cwd: string) {
  const folder = cwd.split(/[\\/]/).filter(Boolean).at(-1);
  return folder ? `${entry.name} · ${folder}` : entry.name;
}
