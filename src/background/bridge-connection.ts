import { LOCAL_EXECUTION_BRIDGE_LIMITS } from "../shared/config";
import {
  BRIDGE_MESSAGE,
  bridgeCommand,
  type BridgeErrorCode,
} from "../shared/local-execution-bridge-protocol";
import { normalizeLocalExecutionBridges } from "../shared/local-execution-bridges";
import { storage } from "../shared/storage";
import { USER_ERROR_CODE, UserError } from "../shared/user-errors";
import { recordOf, trimmedString } from "../shared/values";
import { requestNativeHost } from "./native-request";

type BridgePing = {
  success: true;
  shell?: string;
  shellArgsPreview?: string[];
  platform?: string;
  cwd?: string;
  node?: string;
  env?: Record<string, unknown>;
  localCli?: Record<string, unknown>[];
};

export class BridgeHostError extends Error {
  constructor(
    message: string,
    readonly code?: BridgeErrorCode,
  ) {
    super(message);
    this.name = "BridgeHostError";
  }
}

export async function testLocalExecutionBridge(
  bridgeId: string,
  signal?: AbortSignal,
) {
  const bridge = normalizeLocalExecutionBridges(
    await storage.localExecutionBridges.get(),
  ).find((item) => item.id === bridgeId);
  signal?.throwIfAborted();
  if (!bridge)
    throw new UserError(
      USER_ERROR_CODE.bridgeNotFound,
      "Local execution bridge not found.",
    );
  if (!bridge.hostName)
    throw new UserError(
      USER_ERROR_CODE.bridgeHostRequired,
      "Native host name is required.",
    );
  return requestNativeHost<BridgePing>({
    hostName: bridge.hostName,
    message: { type: BRIDGE_MESSAGE.ping, command: bridgeCommand(bridge) },
    timeoutMs: LOCAL_EXECUTION_BRIDGE_LIMITS.pingTimeoutMs,
    timeoutError: () =>
      new UserError(
        USER_ERROR_CODE.bridgeTimeout,
        "Local execution bridge test timed out.",
      ),
    signal,
    reply(message) {
      if (message.type === BRIDGE_MESSAGE.error) throw bridgeHostError(message);
      if (message.type !== BRIDGE_MESSAGE.pong) return undefined;
      return {
        success: true,
        shell: trimmedString(message.shell),
        shellArgsPreview: Array.isArray(message.shellArgsPreview)
          ? message.shellArgsPreview.map(String)
          : undefined,
        platform: trimmedString(message.platform),
        cwd: trimmedString(message.cwd),
        node: trimmedString(message.node),
        env: recordOf(message.env),
        localCli: Array.isArray(message.localCli)
          ? message.localCli.map(recordOf)
          : undefined,
      };
    },
  });
}

export function bridgeHostError(message: Record<string, unknown>) {
  return new BridgeHostError(
    trimmedString(message.error) || "The execution bridge reported an error.",
    (trimmedString(message.code) || undefined) as BridgeErrorCode | undefined,
  );
}
