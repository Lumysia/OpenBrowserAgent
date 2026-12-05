import { TOOL_OUTPUT_SOURCES } from "../../shared/tool-results";
import { PAGE_TOOL_GROUPS } from "../../shared/agents";
import { assignChatSources } from "../../shared/chat-sources";
import { withCancellationTimeout, type Pause } from "../../shared/cancellation";
import { BROWSER_TOOL_TIMEOUT_MS } from "../../shared/config";
import type { ChatSource } from "../../shared/types";
import { errorMessage } from "../../shared/error-message";
import {
  type RunContext,
  type ToolContext,
  type ToolDefinition,
  type ToolResult,
} from "./types";

type ToolOutcome = {
  text: string;
  output: Record<string, unknown>;
  image?: ToolResult["image"];
  isError: boolean;
  sources: ChatSource[];
};

function helperOutsideLimit(
  run: RunContext,
  pause: Pause,
): RunContext["askHelper"] {
  return (system, prompt, signal) =>
    pause(async () => {
      try {
        return await run.askHelper(system, prompt, signal);
      } catch (error) {
        signal?.throwIfAborted();
        throw new Error(
          `The helper model request failed: ${errorMessage(error)}`,
        );
      }
    });
}

export async function runTool(
  tool: ToolDefinition,
  input: Record<string, unknown>,
  context: ToolContext,
  sources?: { current: ChatSource[] },
): Promise<ToolOutcome> {
  context.signal?.throwIfAborted();
  let result: ToolResult;
  const timeout =
    tool.timeoutMs ??
    (tool.group && PAGE_TOOL_GROUPS.includes(tool.group)
      ? BROWSER_TOOL_TIMEOUT_MS
      : 0);
  try {
    result = timeout
      ? await withCancellationTimeout(
          (signal, pause) =>
            tool.execute(input, {
              ...context,
              signal,
              run: {
                ...context.run,
                askHelper: helperOutsideLimit(context.run, pause),
              },
            }),
          timeout,
          `${tool.name} timed out after ${timeout / 1000} s waiting for the browser. The page may be busy or showing a dialog; try again or take a screenshot.`,
          context.signal,
        )
      : await tool.execute(input, context);
  } catch (error) {
    context.signal?.throwIfAborted();
    const message = errorMessage(error);
    result = { text: message, details: { error: message }, isError: true };
  }
  const now = Date.now();
  const {
    sources: merged,
    added,
    cited,
  } = sources
    ? assignChatSources(
        sources.current,
        (result.sources || []).map((source) => ({
          ...source,
          id: "",
          createdAt: now,
        })),
      )
    : { sources: [], added: [], cited: [] };
  if (sources) sources.current = merged;
  const cite = cited.length
    ? `\nCite as: ${cited.map((source) => `[[cite:${source.id}]] ${source.title}`).join("; ")}`
    : "";
  return {
    text: `${result.text}${cite}`,
    output: {
      ...(result.details || {}),
      ...(result.isError && !result.details?.error
        ? { error: result.text }
        : {}),
      ...(added.length ? { [TOOL_OUTPUT_SOURCES]: added } : {}),
    },
    image: result.image,
    isError: !!result.isError,
    sources: cited,
  };
}
