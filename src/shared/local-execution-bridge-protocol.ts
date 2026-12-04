import type { LocalExecutionBridgeConfig } from "./types";

export const BRIDGE_MESSAGE = {
  ping: "command.ping",
  run: "command.run",
  cancel: "command.cancel",
  pong: "command.pong",
  error: "command.error",
  done: "command.done",
  stdout: "stdout",
  stderr: "stderr",
} as const;

export const BRIDGE_ERROR = {
  unknownShellConfig: "unknownShellConfig",
  badSecret: "badSecret",
  missingCommand: "missingCommand",
  timeout: "timeout",
  exitCode: "exitCode",
  spawnFailed: "spawnFailed",
  unknownMessage: "unknownMessage",
} as const;

export type BridgeErrorCode = (typeof BRIDGE_ERROR)[keyof typeof BRIDGE_ERROR];

export function bridgeCommand(
  bridge: Pick<
    LocalExecutionBridgeConfig,
    "id" | "name" | "bridgeKey" | "hostAddress" | "secret"
  >,
) {
  return {
    id: bridge.id,
    key: bridge.bridgeKey || bridge.id,
    name: bridge.name,
    hostAddress: bridge.hostAddress || "",
    secret: bridge.secret || "",
  };
}
