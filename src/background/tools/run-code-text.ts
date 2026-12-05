import {
  CODE_RUN_STOP,
  type CodeRunResult,
} from "../../shared/code-sandbox/protocol";
import {
  BYTES_PER_MIB,
  CODE_RUN_LIMITS,
  MS_PER_SECOND,
} from "../../shared/config";
import { workspaceSource } from "./source-handles";

export type SavedFiles = {
  written: Array<{ path: string; chars: number }>;
  failed: Array<{ path: string; error: string }>;
};

const CUT_NOTE = `[Output cut: a run returns at most ${CODE_RUN_LIMITS.outputMaxChars} characters of output, result and error together.]`;

function seconds(ms: number) {
  return Number((ms / MS_PER_SECOND).toFixed(1));
}

function timeoutError(error: string, timeoutMs: number) {
  const where = error.split("\n").slice(1).join("\n");
  const advice =
    timeoutMs < CODE_RUN_LIMITS.maxTimeoutMs
      ? `If the work needs longer, pass timeoutMs (up to ${CODE_RUN_LIMITS.maxTimeoutMs}); otherwise make it do less.`
      : `That is the longest a run may take: make the code do less work, for example by looping over less data per call.`;
  return [
    `It ran over its ${seconds(timeoutMs)} s time limit and was stopped. ${advice}`,
    where && `Stopped at:\n${where}`,
  ]
    .filter(Boolean)
    .join("\n");
}

function failureText(result: CodeRunResult, timeoutMs: number) {
  if (!result.error) return undefined;
  if (result.stopped === CODE_RUN_STOP.timeout)
    return timeoutError(result.error, timeoutMs);
  if (result.stopped === CODE_RUN_STOP.memory)
    return `${result.error}\nThe code used more than ${CODE_RUN_LIMITS.memoryBytes / BYTES_PER_MIB} MB of memory and was stopped: handle the data in smaller pieces.`;
  return result.error;
}

export function runCodeText(
  result: CodeRunResult,
  saved: SavedFiles,
  timeoutMs: number,
) {
  const head = !result.error
    ? `[The code ran in ${result.durationMs} ms]`
    : result.stopped === CODE_RUN_STOP.timeout
      ? `[The code was stopped after ${result.durationMs} ms]`
      : `[The code failed after ${result.durationMs} ms]`;
  const error = failureText(result, timeoutMs);
  return [
    head,
    result.outputTruncated && CUT_NOTE,
    result.output && `Output:\n${result.output}`,
    result.value !== undefined && `Result: ${result.value}`,
    error && `Error: ${error}`,
    ...saved.written.map(
      (file) => `Wrote ${workspaceSource(file.path)} (${file.chars} chars).`,
    ),
    ...saved.failed.map(
      (file) => `Could not save ${file.path}: ${file.error}.`,
    ),
    !result.output &&
      result.value === undefined &&
      !result.error &&
      !saved.written.length &&
      "No output: print with console.log or end with an expression.",
  ]
    .filter(Boolean)
    .join("\n");
}
