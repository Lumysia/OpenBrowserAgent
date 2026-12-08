import { TOOL_OUTPUT_SOURCES } from "../../shared/tool-results";
import { PAGE_TOOL_GROUPS } from "../../shared/agents";
import {
  compactSource,
  isVisitableUrl,
  mergeChatSources,
} from "../../shared/chat-sources";
import { withCancellationTimeout, type Pause } from "../../shared/cancellation";
import { BROWSER_TOOL_TIMEOUT_MS } from "../../shared/config";
import type { ChatSource } from "../../shared/types";
import { errorMessage } from "../../shared/error-message";
import { refusedCall } from "./approval";
import { PAGE_MOVED, followPage, pageStill } from "../tasks/page-guard";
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
): Promise<ToolOutcome> {
  context.signal?.throwIfAborted();
  const refused = await refusedCall(tool, input, context);
  if (refused)
    return {
      text: refused,
      output: { error: refused },
      isError: true,
    };
  const page =
    tool.group && PAGE_TOOL_GROUPS.includes(tool.group)
      ? context.run.unattended?.page
      : undefined;
  if (page && !(await pageStill(page)))
    return { text: PAGE_MOVED, output: { error: PAGE_MOVED }, isError: true };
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
  if (page) await followPage(page);
  const changed = recordVisited(context.run.visited, result.sources);
  return {
    text: result.text,
    output: {
      ...(result.details || {}),
      ...(result.isError && !result.details?.error
        ? { error: result.text }
        : {}),
      ...(changed.length ? { [TOOL_OUTPUT_SOURCES]: changed } : {}),
    },
    image: result.image,
    isError: !!result.isError,
  };
}

function recordVisited(
  visited: { current: ChatSource[] },
  found: ToolResult["sources"] = [],
) {
  const now = Date.now();
  const before = visited.current;
  visited.current = mergeChatSources(
    before,
    found
      .filter((source) => isVisitableUrl(source.url))
      .map((source) => compactSource({ ...source, id: "", createdAt: now })),
  );
  return visited.current.filter((source, index) => source !== before[index]);
}
