import { newArtifactHandle } from "../tools/source-handles";
import { estimateTextTokens } from "@earendil-works/pi-ai/utils/estimate";
import type { ArtifactStore } from "../../shared/artifacts";
import { canonicalJson } from "../../shared/sync/codec";
import type { ChatSource } from "../../shared/types";
import { CONTEXT_POLICY, type ContextLimits } from "./policy";

const LABEL_KEYS = [
  "action",
  "tabId",
  "ref",
  "url",
  "query",
  "source",
  "path",
  "name",
];

type Output = { label: string; text: string; handle?: string };

type ToolCallOutput = {
  toolCallId: string;
  toolName: string;
  input: Record<string, unknown>;
  text: string;
  source?: Pick<ChatSource, "title" | "url" | "tabId">;
  repeatable: boolean;
  bounded?: boolean;
};

export type RestoredOutput = Pick<
  ToolCallOutput,
  "toolCallId" | "toolName" | "input" | "text"
> & { artifact?: string };

export function createToolOutputs(
  chatId: string,
  store: ArtifactStore,
  limits: ContextLimits,
) {
  const outputs = new Map<string, Output>();
  const repeats = new Map<string, { text: string; toolCallId: string }>();

  const stored = new Map<string, Promise<string>>();
  function storeText(label: string, text: string) {
    let handle = stored.get(text);
    if (!handle) {
      const name = newArtifactHandle();
      handle = store
        .put({ chatId, handle: name, label, text, createdAt: Date.now() })
        .then(() => name);
      stored.set(text, handle);
      handle.catch(() => stored.delete(text));
    }
    return handle;
  }

  async function persist(toolCallId: string) {
    const output = outputs.get(toolCallId);
    if (!output) return undefined;
    output.handle ||= await storeText(output.label, output.text);
    return output.handle;
  }

  return {
    persist,
    store: storeText,
    has: (toolCallId: string) => outputs.has(toolCallId),
    describe(toolCallId: string) {
      const output = outputs.get(toolCallId);
      if (!output) return undefined;
      const gist = outputGist(output.text);
      return gist ? `${output.label} | ${gist}` : output.label;
    },
    restore({ toolCallId, toolName, input, text, artifact }: RestoredOutput) {
      outputs.set(toolCallId, {
        label: outputLabel(toolName, input, undefined),
        text,
        handle: artifact,
      });
    },
    async accept(call: ToolCallOutput) {
      const text = await shown(call);
      const artifact = outputs.get(call.toolCallId)?.handle;
      return { text, ...(artifact ? { artifact } : {}) };
    },
  };

  async function shown({
    toolCallId,
    toolName,
    input,
    text,
    source,
    repeatable,
    bounded,
  }: ToolCallOutput) {
    outputs.set(toolCallId, {
      label: outputLabel(toolName, input, source),
      text,
    });
    if (repeatable) {
      const key = `${toolName}:${canonicalJson(input)}`;
      const previous = repeats.get(key);
      repeats.set(key, { text, toolCallId });
      if (previous?.text === text) {
        const handle = await persist(previous.toolCallId);
        return `Unchanged since ${handle}: this call returned exactly the same output as the earlier identical call, so the page or data has not changed. Use read with source "${handle}" to see it again.`;
      }
    }
    if (bounded || estimateTextTokens(text) <= limits.outputCapTokens)
      return text;
    const handle = await persist(toolCallId);
    const cut = text.slice(0, limits.outputCapChars);
    const preview = cut.slice(
      0,
      Math.max(cut.lastIndexOf("\n"), cut.length / 2),
    );
    return `${preview}\n[Output truncated: showed ${preview.length} of ${text.length} characters. The full output is stored as "${handle}": continue with read source="${handle}" offset=${preview.length}, or make a narrower request (find, a ref, or a smaller range).]`;
  }
}

function outputLabel(
  toolName: string,
  input: Record<string, unknown>,
  source: ToolCallOutput["source"],
) {
  const args = LABEL_KEYS.flatMap((key) =>
    input[key] === undefined || input[key] === ""
      ? []
      : [`${key}=${short(input[key])}`],
  );
  const from = source
    ? [
        ...(source.tabId === undefined ? [] : [`tab=${source.tabId}`]),
        ...(source.title ? [`title=${short(source.title)}`] : []),
        ...(source.url ? [`url=${short(source.url)}`] : []),
      ]
    : [];
  return [toolName, ...args, ...from]
    .join(" ")
    .slice(0, CONTEXT_POLICY.outputLabelMaxChars);
}

function outputGist(text: string) {
  const first = text.split("\n").find((line) => line.trim()) || "";
  return short(first.trim(), CONTEXT_POLICY.outputGistChars);
}

function short(
  value: unknown,
  max: number = CONTEXT_POLICY.outputLabelPartMaxChars,
) {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > max ? `${text.slice(0, max - 3)}...` : text;
}
