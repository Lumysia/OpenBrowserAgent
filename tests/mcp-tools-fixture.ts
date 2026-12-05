import { MCP_DEFER_TOOL_COUNT } from "../src/shared/config";
import type { McpServerConfig } from "../src/shared/types";

export const NOTES_TOOL = (index: number) => `mcp__Notes__note_${index}`;

export function notesServer(
  count = MCP_DEFER_TOOL_COUNT + 1,
  searchDescription = "Search the notes",
  readOnlyCount = 0,
): McpServerConfig {
  return {
    id: "notes",
    name: "Notes",
    url: "https://example.com/mcp",
    enabled: true,
    omitOrigin: false,
    createdAt: 1,
    updatedAt: 1,
    testedAt: 1,
    tools: [
      {
        name: "note_1",
        description: searchDescription,
        enabled: true,
        ...(readOnlyCount >= 1 ? { readOnlyHint: true } : {}),
        inputSchema: { type: "object", properties: {} },
      },
      ...Array.from({ length: count - 1 }, (_, index) => ({
        name: `note_${index + 2}`,
        description: `Notes tool ${index + 2}`,
        enabled: true,
        ...(index + 2 <= readOnlyCount ? { readOnlyHint: true } : {}),
        inputSchema: { type: "object", properties: {} },
      })),
    ],
  };
}
