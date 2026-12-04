import { CODE_RUN_LIMITS } from "../config";

export const CODE_LANGUAGE = {
  javascript: "javascript",
} as const;

type CodeLanguage = (typeof CODE_LANGUAGE)[keyof typeof CODE_LANGUAGE];

export type CodeRunRequest = {
  id: string;
  language: CodeLanguage;
  code: string;
  input?: unknown;
  files: Record<string, string>;
  workspaceFiles?: Record<string, number>;
  readOnly?: boolean;
  timeoutMs: number;
};

export const CODE_READ_ONLY_WRITE_ERROR =
  "writeFile is not available: this run runs on its own and may only read. Print the result instead.";

export const CODE_RUN_STOP = {
  timeout: "timeout",
  memory: "memory",
  killed: "killed",
  canceled: "canceled",
} as const;

export type CodeRunStop = (typeof CODE_RUN_STOP)[keyof typeof CODE_RUN_STOP];

export type CodeRunFile = { path: string; content: string };

export const CODE_ISOLATION = {
  sandboxPage: "sandboxPage",
  interpreter: "interpreter",
} as const;

type CodeIsolation = (typeof CODE_ISOLATION)[keyof typeof CODE_ISOLATION];

export type CodeRunResult = {
  output: string;
  outputTruncated: boolean;
  value?: string;
  error?: string;
  stopped?: CodeRunStop;
  files: CodeRunFile[];
  durationMs: number;
  isolation?: CodeIsolation;
};

export const CODE_SANDBOX_MESSAGE = {
  init: "code-sandbox:init",
  ready: "code-sandbox:ready",
  run: "code-sandbox:run",
  cancel: "code-sandbox:cancel",
  result: "code-sandbox:result",
} as const;

export type CodeSandboxInit = {
  type: typeof CODE_SANDBOX_MESSAGE.init;
  workerSource: string;
  wasm: ArrayBuffer;
};

export type CodeSandboxReady = {
  type: typeof CODE_SANDBOX_MESSAGE.ready;
  isolated: boolean;
  error?: string;
};

export type CodeSandboxRun = {
  type: typeof CODE_SANDBOX_MESSAGE.run;
  request: CodeRunRequest;
};

export type CodeSandboxCancel = {
  type: typeof CODE_SANDBOX_MESSAGE.cancel;
  id: string;
};

export type CodeSandboxResult = {
  type: typeof CODE_SANDBOX_MESSAGE.result;
  id: string;
  result: CodeRunResult;
};

export type CodeWorkerRun = {
  type: typeof CODE_SANDBOX_MESSAGE.run;
  module: WebAssembly.Module;
  request: CodeRunRequest;
};

export function codeRunTimeout(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0
    ? Math.min(
        CODE_RUN_LIMITS.maxTimeoutMs,
        Math.max(CODE_RUN_LIMITS.minTimeoutMs, Math.round(number)),
      )
    : CODE_RUN_LIMITS.defaultTimeoutMs;
}

export function stoppedResult(
  stopped: CodeRunStop,
  error: string,
  durationMs = 0,
): CodeRunResult {
  return {
    output: "",
    outputTruncated: false,
    error,
    stopped,
    files: [],
    durationMs,
  };
}
