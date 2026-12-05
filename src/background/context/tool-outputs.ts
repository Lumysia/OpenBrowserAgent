import {
  newArtifactHandle,
  stableArtifactHandle,
} from "../tools/source-handles";
import { estimateTextTokens } from "@earendil-works/pi-ai/utils/estimate";
import type { ArtifactStore } from "../../shared/artifacts";
import { canonicalJson } from "../../shared/sync/codec";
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

type Output = { label: string; text: string; gist: string; handle?: string };

type ToolCallOutput = {
  toolCallId: string;
  toolName: string;
  input: Record<string, unknown>;
  text: string;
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

  const put = (handle: string, label: string, text: string) =>
    store
      .put({ chatId, handle, label, text, createdAt: Date.now() })
      .then(() => handle);

  const stored = new Map<string, Promise<string>>();
  function storeText(label: string, text: string) {
    let handle = stored.get(text);
    if (!handle) {
      handle = put(newArtifactHandle(), label, text);
      stored.set(text, handle);
      handle.catch(() => stored.delete(text));
    }
    return handle;
  }

  async function persist(toolCallId: string) {
    const output = outputs.get(toolCallId);
    if (!output) return undefined;
    output.handle ||= await put(
      stableArtifactHandle(chatId, toolCallId),
      output.label,
      output.text,
    );
    return output.handle;
  }

  return {
    persist,
    store: storeText,
    has: (toolCallId: string) => outputs.has(toolCallId),
    describe(toolCallId: string) {
      const output = outputs.get(toolCallId);
      if (!output) return undefined;
      return output.gist ? `${output.label} | ${output.gist}` : output.label;
    },
    restore({ toolCallId, toolName, input, text, artifact }: RestoredOutput) {
      outputs.set(toolCallId, {
        label: outputLabel(toolName, input),
        text,
        gist: outputGist(text),
        handle: artifact,
      });
    },
    async accept(call: ToolCallOutput) {
      const text = await shown(call);
      const output = outputs.get(call.toolCallId)!;
      output.gist = outputGist(text);
      return { text, ...(output.handle ? { artifact: output.handle } : {}) };
    },
  };

  async function shown({
    toolCallId,
    toolName,
    input,
    text,
    repeatable,
    bounded,
  }: ToolCallOutput) {
    outputs.set(toolCallId, {
      label: outputLabel(toolName, input),
      text,
      gist: "",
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

function outputLabel(toolName: string, input: Record<string, unknown>) {
  const args = LABEL_KEYS.flatMap((key) =>
    input[key] === undefined || input[key] === ""
      ? []
      : [`${key}=${short(input[key])}`],
  );
  return [toolName, ...args]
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
