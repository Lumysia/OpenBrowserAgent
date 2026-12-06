import { trimmedString } from "../../shared/values";
import { SKILL_ENTRY_PATH } from "../../shared/skills";
import { TOOL_NAME } from "../../shared/tool-names";
import { READ_BATCH, readBatch } from "./read-batch";
import { loadSource, skillFile } from "./read-sources";
import { loadedResult, sliceRange, textResult, textSlice } from "./read-text";
import { parseSource, skillSource } from "./source-handles";
import {
  fail,
  schema,
  type RunContext,
  type ToolDefinition,
  type ToolResult,
} from "./types";

export const readTool: ToolDefinition = {
  name: TOOL_NAME.read,
  effects: "read",
  readOnly: true,
  boundedOutput: true,
  timeoutMs: 120_000,
  summary: "Read text in ranges",
  description:
    'Read a source in character ranges: "tab" or "tab:ID" (page text as Markdown; "tab" is the tab you are working on), a stored output handle "art-…", "visited" (the pages opened or found in this chat, one per line as title | url | description; search finds one), a URL (web pages as Markdown of their HTML, fetched with the browser\'s cookies for the site, without running scripts), "attachment:ID", "skill:NAME" or "skill:NAME/PATH", "workspace:PATH". Continue with the offset it reports. search returns the matches in the whole source with their offsets and the text around them (plain text, case-insensitive, or /regex/flags), to read on from one. sources reads several at once (such as one data URL with different ids), each under its own heading; with search, each is searched. Images come back as images, the two newest kept in view; PDF, Word, Excel, PowerPoint and OpenDocument files as their text.',
  parameters: schema({
    source: { type: "string", description: 'What to read. Defaults to "tab".' },
    sources: {
      type: "array",
      items: { type: "string" },
      maxItems: READ_BATCH.maxSources,
      description: "Several sources to read in one call, instead of source.",
    },
    offset: { type: "number" },
    limit: { type: "number", description: "Characters to return." },
    search: {
      type: "string",
      description: "Text or /regex/ to find instead of reading a range.",
    },
    encoding: {
      type: "string",
      enum: ["text", "base64"],
      description: "base64: the raw bytes of a file or URL.",
    },
    charset: {
      type: "string",
      description:
        "Character set to decode a URL's text with, such as gbk or shift_jis, when the response shows garbled characters.",
    },
  }),
  async execute(input, context) {
    const many = Array.isArray(input.sources)
      ? input.sources.map((value) => trimmedString(value)).filter(Boolean)
      : [];
    if (many.length) {
      if (trimmedString(input.source))
        return fail("Give source for one, or sources for several, not both.");
      if (many.length > READ_BATCH.maxSources)
        return fail(`At most ${READ_BATCH.maxSources} sources per call.`);
      return readBatch(many, input, context);
    }
    const { run, signal } = context;
    const source = parseSource(trimmedString(input.source));
    if (source.kind === "skill")
      return readSkill(run, source.name, source.path, input);
    const loaded = await loadSource(source, input, run, signal);
    return "result" in loaded
      ? loaded.result
      : loadedResult(loaded.text, input, run.limits.outputCapChars);
  },
};

function readSkill(
  run: RunContext,
  name: string,
  path: string,
  input: Record<string, unknown>,
): ToolResult {
  const found = skillFile(run, name, path);
  if ("error" in found) return fail(found.error);
  const { skill, file } = found;
  const others =
    path === SKILL_ENTRY_PATH && skill.files.length > 1
      ? `\n[Other files: ${skill.files
          .filter((item) => item !== file)
          .map((item) => skillSource(skill.name, item.path))
          .join(", ")}]`
      : "";
  const source = skillSource(skill.name, file.path);
  if (trimmedString(input.search))
    return textResult(
      source,
      file.content,
      input,
      { details: { source, name: skill.name, chars: file.content.length } },
      run.limits.outputCapChars,
    );
  const max = run.limits.skillReadChars;
  const { offset, end } = sliceRange(file.content, input, max);
  const total = file.content.length;
  const truncated = end < total;
  const note = truncated
    ? `\n[Truncated: showed characters ${offset}-${end} of ${total} of ${source}. The rest is not shown: continue with read source="${source}" offset=${end}.]`
    : "";
  return {
    text: `${textSlice(source, file.content, input, max)}${note}${others}`,
    details: {
      source,
      name: skill.name,
      chars: total,
      shown: end - offset,
      truncated,
    },
  };
}
