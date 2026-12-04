import type { McpServerConfig } from "./mcp";

export type McpServerPreset = Pick<
  McpServerConfig,
  "id" | "name" | "url" | "description" | "headers" | "omitOrigin"
>;

export const MCP_SERVER_PRESETS: readonly McpServerPreset[] = [
  preset(
    "exa",
    "https://mcp.exa.ai/mcp",
    "Web search and webpage content extraction.",
  ),
  preset(
    "parallel",
    "https://search.parallel.ai/mcp",
    "Web search with excerpts, and webpage fetching.",
  ),
  preset(
    "tinyfish",
    "https://agent.tinyfish.ai/mcp",
    "Web and news search.",
    { "X-TinyFish-Access-Mode": "keyless" },
    true,
  ),
  preset(
    "firecrawl",
    "https://mcp.firecrawl.dev/v2/mcp",
    "Web search, webpage scraping and document parsing. Low free rate limit.",
  ),
];

function preset(
  name: string,
  url: string,
  description: string,
  headers: Record<string, string> = {},
  omitOrigin = false,
): McpServerPreset {
  return { id: `builtin_${name}`, name, url, description, headers, omitOrigin };
}

export function findMcpServerPreset(id: string) {
  return MCP_SERVER_PRESETS.find((item) => item.id === id);
}

export function mcpServerFromPreset(
  item: McpServerPreset,
  now = Date.now(),
): McpServerConfig {
  return {
    ...item,
    headers: { ...item.headers },
    enabled: false,
    tools: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function missingMcpServerPresets(servers: McpServerConfig[]) {
  const ids = new Set(servers.map((server) => server.id));
  return MCP_SERVER_PRESETS.filter((item) => !ids.has(item.id));
}
