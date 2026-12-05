import { bytesToBase64 } from "../../shared/binary";
import { errorMessage } from "../../shared/error-message";
import { fileFromSource } from "../downloads/content";
import { callPage } from "../page-agent";
import { refTarget } from "../frame-points";
import type { Step, StepOutcome } from "./act-steps";
import type { RunContext } from "./types";

const UPLOAD_MAX_BYTES = 25 * 1024 * 1024;

export const UPLOAD_SOURCES_HELP =
  '"attachment:ID", "workspace:PATH", "art-…" or "tab"';

export async function uploadStep(
  run: RunContext,
  tabId: number,
  step: Step,
  signal?: AbortSignal,
): Promise<StepOutcome> {
  const sources = (Array.isArray(step.files) ? step.files : [])
    .map((value) => String(value).trim())
    .filter(Boolean);
  if (!sources.length)
    return { error: `upload needs files: a list of ${UPLOAD_SOURCES_HELP}.` };
  const uploads = [];
  let total = 0;
  for (const source of sources) {
    try {
      const { blob, name } = await fileFromSource(run, source, signal);
      total += blob.size;
      if (total > UPLOAD_MAX_BYTES)
        return {
          error: `The files are larger than ${UPLOAD_MAX_BYTES / 1024 / 1024} MB together.`,
        };
      uploads.push({
        name,
        type: blob.type,
        base64: bytesToBase64(new Uint8Array(await blob.arrayBuffer())),
      });
    } catch (error) {
      signal?.throwIfAborted();
      return { error: `${source}: ${errorMessage(error)}` };
    }
  }
  const { value } = await callPage<{
    ok: boolean;
    error?: string;
    note?: string;
  }>(
    refTarget(tabId, step.ref),
    "step",
    {
      step: { action: "upload", ref: step.ref, x: step.x, y: step.y, uploads },
    },
    signal,
  );
  return { error: value.ok ? undefined : value.error, note: value.note };
}
