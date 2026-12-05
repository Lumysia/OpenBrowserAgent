import { sessionHint } from "../mcp-session-hint";
import { mcpResultView } from "../../shared/mcp-sources";
import { isMcpServerTested } from "../../shared/mcp";
import { TOOL_NAME } from "../../shared/tool-names";
import type { McpServerConfig } from "../../shared/types";
import {
  executeMcpTool,
  MCP_SERVER_ACTIONS,
  runMcpServersAction,
  mcpToolName,
  sanitizeMcpInputSchema,
} from "../mcp-tools";
import { json, schema, type ToolDefinition } from "./types";

const MCP_EMPTY_RESULT = "The tool returned no content.";

export const mcpServersTool: ToolDefinition = {
  name: TOOL_NAME.mcpServers,
  effects: "act",
  group: "mcpServers",
  onDemand: true,
  summary: "Add, test and manage MCP servers",
  description:
    "Manage Streamable HTTP MCP servers: list (servers with their tools' names and one-line descriptions; add tool, a tool's name, to see that tool's full input schema), add (name, url, headers, omitOrigin), update, test (discovers its tools), delete. Tools of tested, enabled servers become loadable with toolSearch in the next chat.",
  parameters: schema(
    {
      action: {
        type: "string",
        enum: MCP_SERVER_ACTIONS,
      },
      serverId: { type: "string" },
      tool: {
        type: "string",
        description: "list: a tool's name, to see its full input schema.",
      },
      name: { type: "string" },
      description: { type: "string" },
      url: { type: "string" },
      enabled: { type: "boolean" },
      headers: { type: "object" },
      omitOrigin: {
        type: "boolean",
        description:
          "Send requests without the browser Origin header, for servers that reject browser requests.",
      },
    },
    ["action"],
  ),
  async execute(input) {
    return json((await runMcpServersAction(input)) as Record<string, unknown>);
  },
};

export function mcpToolDefinitions(
  servers: McpServerConfig[],
): ToolDefinition[] {
  return servers
    .filter((server) => server.enabled && isMcpServerTested(server))
    .flatMap((server) =>
      (server.tools || [])
        .filter((tool) => tool.enabled)
        .map((tool): ToolDefinition => {
          const description =
            tool.description || `${tool.name} on ${server.name}`;
          return {
            name: mcpToolName(server, tool.name),
            group: "mcp",
            effects: tool.readOnlyHint ? "read" : "act",
            onDemand: true,
            summary: `${server.name}: ${description.split("\n")[0].slice(0, 120)}`,
            description: `${description} (MCP server ${server.name})`,
            parameters: sanitizeMcpInputSchema(tool.inputSchema),
            async execute(input, { signal }) {
              const name = mcpToolName(server, tool.name);
              const output = (await executeMcpTool(
                name,
                input,
                signal,
              )) as Record<string, unknown>;
              const view = mcpResultView(output);
              const failed = output.success === false;
              const error =
                typeof output.error === "string" ? output.error : undefined;
              const body = error ?? (view.text || MCP_EMPTY_RESULT);
              const hint = failed ? await sessionHint(input, server.name) : "";
              return {
                text: hint ? `${body}\n${hint}` : body,
                details: output,
                isError: failed,
                sources: view.sources,
              };
            },
          };
        }),
    );
}
