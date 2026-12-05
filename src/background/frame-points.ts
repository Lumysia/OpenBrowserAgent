import { frameOfRef, TOP_FRAME_ID } from "../shared/page-refs";
import type { FrameSlot } from "../shared/snapshot-lines";
import { callFrames, callPage, type PageTarget } from "./page-agent";
import { childFor, frameChain, pageFrames } from "./page-frames";

type Point = { x: number; y: number };
type Placed = Point & { error?: string; note?: string };

const MAX_FRAME_DEPTH = 10;

export const refTarget = (tabId: number, ref: unknown): PageTarget => ({
  tabId,
  frameId: frameOfRef(ref),
});

export async function pointInTop(
  tabId: number,
  frameId: number,
  point: Point,
  options: { force?: boolean; test?: boolean },
  signal?: AbortSignal,
): Promise<Placed> {
  let current: Point = point;
  const notes: string[] = [];
  for (const frame of await frameChain(tabId, frameId)) {
    const { value: index } = await callPage<number>(
      { tabId, frameId: frame.frameId },
      "frameIndex",
      {},
      signal,
    );
    const slot: FrameSlot = { index, url: frame.url };
    const { value } = await callPage<Placed>(
      { tabId, frameId: frame.parentFrameId },
      "framePoint",
      { slot, ...current, force: options.force, test: options.test },
      signal,
    );
    if (value.error) return value;
    if (value.note) notes.push(value.note);
    current = { x: value.x, y: value.y };
  }
  return notes.length ? { ...current, note: notes.join("; ") } : current;
}

export async function frameAtPoint(
  tabId: number,
  point: Point,
  signal?: AbortSignal,
): Promise<Point & { frameId: number }> {
  let target = { frameId: TOP_FRAME_ID, ...point };
  const frames = await pageFrames(tabId);
  for (let depth = 0; depth < MAX_FRAME_DEPTH; depth++) {
    const { value: inner } = await callPage<
      (Point & { slot: FrameSlot }) | null
    >(
      { tabId, frameId: target.frameId },
      "frameAt",
      { x: target.x, y: target.y },
      signal,
    );
    if (!inner) return target;
    const children = frames.filter(
      (frame) => frame.parentFrameId === target.frameId,
    );
    const replies = await callFrames(
      tabId,
      children.map(({ frameId }) => ({ frameId, optional: true })),
      "frameIndex",
      {},
      signal,
    );
    const child = childFor(
      replies.map((reply) => ({ ...reply, frameIndex: Number(reply.value) })),
      inner.slot,
      new Map(frames.map((frame) => [frame.frameId, frame] as const)),
    );
    if (!child) return target;
    target = { frameId: child.frameId, x: inner.x, y: inner.y };
  }
  return target;
}
