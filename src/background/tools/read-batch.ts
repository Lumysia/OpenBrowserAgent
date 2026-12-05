import { trimmedString } from "../../shared/values";
import { errorMessage } from "../../shared/error-message";
import { CONTEXT_POLICY, tokenChars } from "../context/policy";
import { loadSource } from "./read-sources";
import { sliceRange, textSlice, type Loaded } from "./read-text";
import { parseSource } from "./source-handles";
import { searchText } from "./text-search";
import type { ToolContext, ToolResult } from "./types";

export const READ_BATCH = { maxSources: 30, concurrency: 4 } as const;

type Section = { label: string; body: string; ok: boolean; loaded?: Loaded };

async function eachLimited<T, R>(
  items: T[],
  limit: number,
  work: (item: T) => Promise<R>,
) {
  const results: R[] = new Array(items.length);
  let next = 0;
  const lane = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await work(items[index]);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, lane),
  );
  return results;
}

function section(value: string, loaded: Loaded, search: string): Section {
  if ("result" in loaded)
    return {
      label: value,
      body: loaded.result.image
        ? "An image: read this source on its own to see it."
        : loaded.result.text,
      ok: !loaded.result.isError,
      loaded,
    };
  const { label, text, note } = loaded.text;
  const found = search ? searchText(label, text, search) : undefined;
  if (found && "error" in found)
    return { label, body: found.error, ok: false, loaded };
  return {
    label,
    body: [found ? found.text : text, note].filter(Boolean).join("\n"),
    ok: true,
    loaded,
  };
}

export async function readBatch(
  values: string[],
  input: Record<string, unknown>,
  { run, signal }: ToolContext,
): Promise<ToolResult> {
  const search = trimmedString(input.search);
  const itemInput = { encoding: input.encoding, charset: input.charset };
  const sections = await eachLimited(
    values,
    READ_BATCH.concurrency,
    async (value) => {
      try {
        const loaded = await loadSource(
          parseSource(value),
          itemInput,
          run,
          signal,
        );
        return section(value, loaded, search);
      } catch (error) {
        signal?.throwIfAborted();
        return { label: value, body: errorMessage(error), ok: false };
      }
    },
  );
  const failed = sections.filter((item) => !item.ok).length;
  const title = `${values.length} sources${search ? ` searched for "${search}"` : ""}${failed ? `, ${failed} failed` : ""}`;
  const whole = sections
    .map((item, index) => `## ${index + 1}. ${item.label}\n${item.body}`)
    .join("\n\n");
  const sources = sections.flatMap((item) =>
    item.loaded && "text" in item.loaded
      ? item.loaded.text.sources || []
      : item.loaded?.result.sources || [],
  );
  const details = {
    sources: values.length,
    failed,
    ...(search ? { search } : {}),
  };
  const isError = failed === values.length;
  const max = tokenChars(CONTEXT_POLICY.readMaxTokens);
  const { offset, end } = sliceRange(whole, input, max);
  if (offset === 0 && end === whole.length)
    return { text: `[${title}]\n${whole}`, details, sources, isError };
  const handle = await run.storeArtifact(`read of ${title}`, whole);
  return {
    text: `${textSlice(`${handle}: ${title}`, whole, input, max)}\n[The whole result is stored as "${handle}": read on with source="${handle}" and offset=${end}, or search it.]`,
    details: { ...details, artifact: handle },
    sources,
    isError,
  };
}
