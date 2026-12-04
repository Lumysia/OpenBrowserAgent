import type { Messages } from "../shared/i18n";
import {
  findMcpServerPreset,
  type McpServerPreset,
} from "../shared/mcp-presets";
import type { McpServerConfig } from "../shared/types";

export function mcpPresetDescription(preset: McpServerPreset, t: Messages) {
  const texts: Record<string, string> = t.display.mcpServerPresets;
  return Object.hasOwn(texts, preset.name)
    ? texts[preset.name]
    : preset.description;
}

export function mcpServerDescription(server: McpServerConfig, t: Messages) {
  const preset = findMcpServerPreset(server.id);
  return preset && server.description === preset.description
    ? mcpPresetDescription(preset, t)
    : server.description;
}
