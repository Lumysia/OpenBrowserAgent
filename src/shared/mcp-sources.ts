import { compactSource, dedupeSources } from "./chat-sources";
import { viewMcpResult } from "./mcp-result";

export function mcpResultView(output: Record<string, unknown>) {
  const { text, records } = viewMcpResult(output.result);
  const now = Date.now();
  return {
    text,
    records,
    sources: dedupeSources(
      records.map((record) =>
        compactSource({
          id: "",
          kind: "page",
          createdAt: now,
          title: record.title,
          url: record.url,
          snippet: record.description,
        }),
      ),
    ),
  };
}
