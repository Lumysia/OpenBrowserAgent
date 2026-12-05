import { matchLines } from "../shared/line-search";
import { frameOfRef } from "../shared/page-refs";
import {
  cutLines,
  renderLines,
  stitchLines,
  type FrameSlot,
  type Line,
  type SnapshotOptions,
  type SnapshotPart,
} from "../shared/snapshot-lines";
import { callFrameTree, stitchTree, type FrameTree } from "./page-frames";

const FULL_PAGE_MAX_CHARS = 400_000;
const PAGE_ITEM_CAP = 50;
const SCROLLS_SHARE = 1.2;

type Scroll = { top: number; viewport: number; height: number };
type SnapshotReply = { parts: Record<string, SnapshotPart>; scroll: Scroll };
type MarkdownBlock = string | { frame: FrameSlot };

export type SnapshotRequest = {
  ref?: string;
  scope: string;
  urls: boolean;
  capChars: number;
  maxChars?: number;
  itemCap?: number;
};

function snapshotVariants(request: SnapshotRequest) {
  const page: SnapshotOptions = {
    mode: "page",
    urls: request.urls,
    maxChars: FULL_PAGE_MAX_CHARS,
  };
  const viewport: SnapshotOptions = {
    mode: "viewport",
    urls: request.urls,
    ...(request.maxChars !== undefined && { maxChars: request.maxChars }),
    ...(request.itemCap !== undefined && { itemCap: request.itemCap }),
  };
  if (request.ref) return { page };
  if (request.scope === "viewport") return { viewport };
  if (request.scope === "page")
    return { page, capped: { ...page, itemCap: PAGE_ITEM_CAP } };
  return { page, viewport };
}

function framedCall(
  tabId: number,
  method: string,
  args: Record<string, unknown>,
  ref: string | undefined,
  signal?: AbortSignal,
) {
  return callFrameTree(
    tabId,
    method,
    { all: args, ...(ref ? { root: { ref } } : {}) },
    signal,
    ref ? frameOfRef(ref) : undefined,
  );
}

function stitchedPart(tree: FrameTree, variant: string, maxChars?: number) {
  const part = stitchTree<SnapshotPart>(tree, (reply, contentOf) => {
    const own = (reply.value as SnapshotReply).parts[variant];
    let truncated = own.truncated;
    const lines = stitchLines(own.lines, (slot) => {
      const child = contentOf(slot);
      if (child?.truncated) truncated = true;
      return child?.lines;
    });
    return { lines, truncated };
  });
  return cutLines(part, maxChars ?? FULL_PAGE_MAX_CHARS);
}

function scrollNote({ top, viewport, height }: Scroll) {
  if (height <= viewport * SCROLLS_SHARE) return "";
  return `[Scrolled to y=${top}-${top + viewport} of ${height}px.]\n`;
}

function viewportText(part: SnapshotPart, { top, viewport, height }: Scroll) {
  return `[Viewport y=${top}-${top + viewport} of ${height}px; content outside it is not shown. Scroll with act, or use find.]\n${renderLines(part)}`;
}

export async function snapshotPage(
  tabId: number,
  request: SnapshotRequest,
  signal?: AbortSignal,
) {
  const variants = snapshotVariants(request);
  const tree = await framedCall(
    tabId,
    "snapshot",
    { variants },
    request.ref,
    signal,
  );
  const { title, description, url } = tree.root;
  const scroll = (tree.root.value as SnapshotReply).scroll;
  const part = (variant: string) =>
    stitchedPart(
      tree,
      variant,
      variant === "viewport" ? request.maxChars : undefined,
    );
  const result = (scope: string, text: string, full?: string) => ({
    scope,
    text,
    title,
    description,
    url,
    ...(full !== undefined && { full }),
  });
  if (request.ref) return result("ref", renderLines(part("page")));
  if (request.scope === "viewport")
    return result("viewport", viewportText(part("viewport"), scroll));
  const full = renderLines(part("page"));
  if (request.scope === "page" && full.length > request.capChars)
    return result("page", scrollNote(scroll) + renderLines(part("capped")));
  if (full.length <= request.capChars)
    return result("page", `${scrollNote(scroll)}${full}`);
  return result("viewport", viewportText(part("viewport"), scroll), full);
}

export async function findInPage(
  tabId: number,
  query: string,
  limit: number,
  ref: string | undefined,
  signal?: AbortSignal,
) {
  const tree = await framedCall(
    tabId,
    "snapshot",
    { variants: { all: { mode: "all", textMax: Infinity } } },
    ref,
    signal,
  );
  const { lines } = stitchedPart(tree, "all", Infinity);
  return {
    ...matchLines(
      lines.map((line: Line) => line.text),
      query,
      limit,
    ),
    title: tree.root.title,
    url: tree.root.url,
  };
}

export async function pageText(tabId: number, signal?: AbortSignal) {
  const tree = await framedCall(tabId, "markdown", {}, undefined, signal);
  const text = stitchTree<string>(tree, (reply, contentOf) =>
    (reply.value as { blocks: MarkdownBlock[] }).blocks
      .map((block) =>
        typeof block === "string" ? block : contentOf(block.frame) || "",
      )
      .filter(Boolean)
      .join("\n\n"),
  );
  return {
    text,
    title: tree.root.title,
    description: tree.root.description,
    url: tree.root.url,
  };
}
