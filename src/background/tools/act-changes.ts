import { errorMessage } from "../../shared/error-message";
import { TOP_FRAME_ID } from "../../shared/page-refs";
import { callFrames, type FrameReply } from "../page-agent";
import { pageFrames } from "../page-frames";

export type PageChanges = {
  lines: string[];
  notes?: string[];
  fresh?: boolean;
  mutated?: boolean;
};

async function everyFrame(
  tabId: number,
  method: string,
  args: Record<string, unknown>,
  signal?: AbortSignal,
) {
  const frames = await pageFrames(tabId);
  return callFrames(
    tabId,
    frames.map(({ frameId }) => ({
      frameId,
      optional: frameId !== TOP_FRAME_ID,
    })),
    method,
    args,
    signal,
  );
}

export async function beginChanges(tabId: number, signal?: AbortSignal) {
  await everyFrame(tabId, "begin", {}, signal);
}

function merged(replies: FrameReply[]): PageChanges {
  const [top, ...frames] = replies;
  const changes = { ...(top.value as PageChanges) };
  const lines = [...changes.lines];
  const notes = [...(changes.notes || [])];
  let mutated = changes.mutated !== false;
  for (const frame of frames) {
    const value = frame.value as PageChanges;
    if (value.fresh) continue;
    if (value.lines.length)
      lines.push(`In frame ${frame.url}:`, ...value.lines);
    notes.push(...(value.notes || []));
    mutated ||= value.mutated !== false;
  }
  return { ...changes, lines, notes, mutated: mutated && !changes.fresh };
}

export async function pageChanges(
  tabId: number,
  method: "stepChanges" | "changes",
  args: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<PageChanges> {
  try {
    return merged(await everyFrame(tabId, method, args, signal));
  } catch (error) {
    signal?.throwIfAborted();
    return {
      lines: [`(Could not read changes: ${errorMessage(error)})`],
      mutated: true,
    };
  }
}
