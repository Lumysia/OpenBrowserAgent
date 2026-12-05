import { clampInt, trimmedString } from "../../shared/values";
import { bytesToBase64 } from "../../shared/binary";
import { documentText } from "../file-text";
import { CONTEXT_POLICY, tokenChars } from "../context/policy";
import { searchText } from "./text-search";
import { fail, type SourceInput, type ToolResult } from "./types";

export type LoadedText = {
  label: string;
  text: string;
  details: Record<string, unknown>;
  sources?: SourceInput[];
  note?: string;
};

export type Loaded = { text: LoadedText } | { result: ToolResult };

export function textSlice(
  label: string,
  text: string,
  input: Record<string, unknown>,
  max = tokenChars(CONTEXT_POLICY.readMaxTokens),
) {
  const total = text.length;
  const { offset, end } = sliceRange(text, input, max);
  const position = end < total ? `continue with offset=${end}` : "end";
  return `[${label} | characters ${offset}-${end} of ${total}; ${position}]\n${text.slice(offset, end)}`;
}

export function sliceRange(
  text: string,
  input: Record<string, unknown>,
  max: number,
) {
  const offset = clampInt(input.offset, {
    fallback: 0,
    min: 0,
    max: text.length,
  });
  const limit = clampInt(input.limit, { fallback: max, min: 1, max });
  return { offset, end: Math.min(text.length, offset + limit) };
}

export function textResult(
  label: string,
  text: string,
  input: Record<string, unknown>,
  rest: Omit<ToolResult, "text"> = {},
  max?: number,
): ToolResult {
  const search = trimmedString(input.search);
  if (!search) return { ...rest, text: textSlice(label, text, input, max) };
  const found = searchText(label, text, search);
  if ("error" in found) return fail(found.error, rest.details);
  return {
    ...rest,
    text: found.text,
    details: { ...rest.details, search, matches: found.total },
  };
}

export function loadedResult(
  loaded: LoadedText,
  input: Record<string, unknown>,
): ToolResult {
  const result = textResult(loaded.label, loaded.text, input, {
    details: loaded.details,
    sources: loaded.sources,
  });
  if (result.isError || !loaded.note) return result;
  return { ...result, text: `${result.text}\n${loaded.note}` };
}

export async function binaryText(
  label: string,
  bytes: Uint8Array,
  input: Record<string, unknown>,
  details: Record<string, unknown>,
  sources: SourceInput[],
): Promise<Loaded> {
  if (input.encoding === "base64")
    return {
      text: {
        label: `${label} as base64`,
        text: bytesToBase64(bytes),
        details: { ...details, encoding: "base64" },
      },
    };
  const text = await documentText(bytes);
  if (text === undefined)
    return {
      result: fail(
        `${label} (${bytes.length} bytes) has no text that can be extracted (only PDF, Word, Excel, PowerPoint and OpenDocument files do, and scanned pages have none). Read it with encoding "base64" to pass its bytes on.`,
        details,
      ),
    };
  return { text: { label, text, details, sources } };
}
