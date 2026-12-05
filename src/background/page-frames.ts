import { getBrowserApi } from "../shared/browser-api";
import { TOP_FRAME_ID } from "../shared/page-refs";
import type { FrameSlot } from "../shared/snapshot-lines";
import { callFrames, type FrameReply } from "./page-agent";

export const FRAME_LIMIT = 40;

export type PageFrame = { frameId: number; parentFrameId: number; url: string };

export type FrameTree = {
  root: FrameReply;
  frames: PageFrame[];
  replies: FrameReply[];
};

async function allFrames(tabId: number) {
  const frames = await Promise.resolve(
    getBrowserApi().webNavigation?.getAllFrames({ tabId }),
  ).catch(() => undefined);
  return (frames || []).filter((frame) => !frame.errorOccurred);
}

export async function pageFrames(
  tabId: number,
  root = TOP_FRAME_ID,
): Promise<PageFrame[]> {
  const live = await allFrames(tabId);
  const tree: PageFrame[] = [
    {
      frameId: root,
      parentFrameId: -1,
      url: live.find((frame) => frame.frameId === root)?.url || "",
    },
  ];
  for (let at = 0; at < tree.length && tree.length < FRAME_LIMIT; at++)
    for (const frame of live)
      if (frame.parentFrameId === tree[at].frameId && frame.frameId !== root)
        tree.push({
          frameId: frame.frameId,
          parentFrameId: frame.parentFrameId,
          url: frame.url,
        });
  return tree.slice(0, FRAME_LIMIT);
}

export async function callFrameTree(
  tabId: number,
  method: string,
  args: { all: Record<string, unknown>; root?: Record<string, unknown> },
  signal?: AbortSignal,
  root = TOP_FRAME_ID,
): Promise<FrameTree> {
  const frames = await pageFrames(tabId, root);
  const replies = await callFrames(
    tabId,
    frames.map(({ frameId }) => ({
      frameId,
      optional: frameId !== root,
      ...(frameId === root && args.root ? { args: args.root } : {}),
    })),
    method,
    args.all,
    signal,
  );
  return { root: replies[0], frames, replies };
}

export function stitchTree<R>(
  tree: FrameTree,
  render: (
    reply: FrameReply,
    contentOf: (slot: FrameSlot) => R | undefined,
  ) => R,
): R {
  const frames = new Map(
    tree.frames.map((frame) => [frame.frameId, frame] as const),
  );
  const visit = (reply: FrameReply): R => {
    const children = tree.replies.filter(
      (child) => frames.get(child.frameId)?.parentFrameId === reply.frameId,
    );
    return render(reply, (slot) => {
      const child = childFor(children, slot, frames);
      return child ? visit(child) : undefined;
    });
  };
  return visit(tree.root);
}

export function childFor(
  children: FrameReply[],
  slot: FrameSlot,
  frames: Map<number, PageFrame>,
) {
  if (slot.index >= 0)
    return children.find((child) => child.frameIndex === slot.index);
  const unindexed = children.filter(
    (child) =>
      child.frameIndex < 0 && frames.get(child.frameId)?.url === slot.url,
  );
  return unindexed.length === 1 ? unindexed[0] : undefined;
}

export async function frameChain(tabId: number, frameId: number) {
  const byId = new Map(
    (await allFrames(tabId)).map((frame) => [frame.frameId, frame] as const),
  );
  const chain: PageFrame[] = [];
  for (
    let frame = byId.get(frameId);
    frame && frame.frameId !== TOP_FRAME_ID;
    frame = byId.get(frame.parentFrameId)
  )
    chain.push({
      frameId: frame.frameId,
      parentFrameId: frame.parentFrameId,
      url: frame.url,
    });
  return chain;
}
