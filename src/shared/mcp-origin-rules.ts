import type { McpServerConfig } from "./mcp";
import { getBrowserApi } from "./browser-api";
import { storage } from "./storage";

export const MCP_ORIGIN_RULE_ID_BASE = 41_000;
export const MCP_ORIGIN_RULE_LIMIT = 200;

type DnrApi = Pick<typeof chrome.declarativeNetRequest, "updateDynamicRules">;
type Rule = chrome.declarativeNetRequest.Rule;

export class McpOriginRulesUnsupportedError extends Error {
  constructor() {
    super(
      "This browser cannot send requests without the Origin header, and the server rejects browser requests.",
    );
    this.name = "McpOriginRulesUnsupportedError";
  }
}

export function mcpRequestUrl(url: string) {
  try {
    const parsed = new URL(url);
    if (!/^https?:$/.test(parsed.protocol)) return "";
    parsed.hash = "";
    return parsed.href;
  } catch {
    return "";
  }
}

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

export function buildMcpOriginRules(
  servers: readonly McpServerConfig[],
  initiatorHost: string,
): Rule[] {
  const urls = [
    ...new Set(
      servers
        .filter((server) => server.omitOrigin)
        .map((server) => mcpRequestUrl(server.url))
        .filter(Boolean),
    ),
  ].slice(0, MCP_ORIGIN_RULE_LIMIT);
  return urls.map((url, index) => ({
    id: MCP_ORIGIN_RULE_ID_BASE + index,
    priority: 1,
    action: {
      type: "modifyHeaders" as chrome.declarativeNetRequest.RuleActionType,
      requestHeaders: [
        {
          header: "origin",
          operation: "remove" as chrome.declarativeNetRequest.HeaderOperation,
        },
      ],
    },
    condition: {
      regexFilter: `^${escapeRegex(url)}$`,
      initiatorDomains: [initiatorHost],
      resourceTypes: [
        "xmlhttprequest" as chrome.declarativeNetRequest.ResourceType,
      ],
    },
  }));
}

function dnrApi(): DnrApi | undefined {
  const api = (getBrowserApi() as typeof chrome).declarativeNetRequest;
  return typeof api?.updateDynamicRules === "function" ? api : undefined;
}

export function mcpOriginRulesSupported() {
  return !!dnrApi();
}

function extensionHost() {
  return new URL(getBrowserApi().runtime.getURL("/")).host;
}

const OWN_RULE_IDS = Array.from(
  { length: MCP_ORIGIN_RULE_LIMIT },
  (_, index) => MCP_ORIGIN_RULE_ID_BASE + index,
);

export async function syncMcpOriginRules(extra?: McpServerConfig) {
  const api = dnrApi();
  if (!api) return false;
  const servers = await storage.mcpServers.get();
  await api.updateDynamicRules({
    removeRuleIds: OWN_RULE_IDS,
    addRules: buildMcpOriginRules(
      extra ? [...servers, extra] : servers,
      extensionHost(),
    ),
  });
  return true;
}

export async function prepareMcpRequest(server: McpServerConfig) {
  if (!server.omitOrigin) return;
  if (!(await syncMcpOriginRules(server)))
    throw new McpOriginRulesUnsupportedError();
}

export function setupMcpOriginRules() {
  if (!mcpOriginRulesSupported()) return;
  syncMcpOriginRules().catch((error) =>
    console.warn("Failed to update MCP origin rules", error),
  );
  storage.mcpServers.watch(() => {
    syncMcpOriginRules().catch((error) =>
      console.warn("Failed to update MCP origin rules", error),
    );
  });
}
