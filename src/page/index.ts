import { errorMessage } from "../shared/error-message";
import {
  beginChanges,
  CHANGE_LIMITS,
  hasBaseline,
  settledChanges,
  stepChanges,
} from "./changes";
import { observeBeforeAct, watchPage } from "./text-changes";
import {
  editableText,
  hasText,
  prepareTrustedInput,
  runStep,
  type ActStep,
} from "./actions";
import { submittingRef } from "./form-submit";
import { inputPoint } from "./pointer-actions";
import { noteCss, runEdits, type EditOp } from "./edits";
import { mainMarkdown } from "./html-markdown";
import { metaDescription } from "./meta-description";
import { markdownBlocks, pageMarkdown } from "./markdown";
import { frameAt, framePoint, ownFrameIndex } from "./frames";
import type { FrameSlot } from "../shared/snapshot-lines";
import type { SnapshotOptions } from "./snapshot-controls";
import {
  raiseFloor,
  refCounter,
  resolveRef,
  RefError,
  setRefFrame,
  takeRefNotes,
} from "./refs";
import { searchResults } from "./search-results";
import { snapshotLines } from "./snapshot";
import { reveal } from "./step-result";

type Args = Record<string, unknown> & { refFloor?: number };

function snapshot(args: Args) {
  const root = args.ref
    ? resolveRef(args.ref)
    : document.body || document.documentElement;
  const variants = (args.variants || {}) as Record<string, SnapshotOptions>;
  return {
    parts: Object.fromEntries(
      Object.entries(variants).map(([name, options]) => [
        name,
        snapshotLines(root, options),
      ]),
    ),
    scroll: {
      top: Math.round(scrollY),
      viewport: innerHeight,
      height: document.documentElement.scrollHeight,
    },
  };
}

function requiredNumber(args: Args, name: string) {
  const value = Number(args[name]);
  if (!Number.isFinite(value)) throw new Error(`Missing ${name}`);
  return value;
}

function box(args: Args) {
  const viewport = { width: innerWidth, height: innerHeight };
  if (!args.ref) return { viewport };
  const element = resolveRef(args.ref);
  reveal(element);
  const { left, top, width, height } = element.getBoundingClientRect();
  return { viewport, rect: { x: left, y: top, width, height } };
}

const methods: Record<string, (args: Args) => unknown> = {
  snapshot,
  markdown: () => ({
    blocks: markdownBlocks(document.body || document.documentElement),
  }),
  mainMarkdown: () => ({ text: mainMarkdown(document, "") }),
  watchedText: (args) => {
    const selector = String(args.selector || "");
    if (!selector) return { text: mainMarkdown(document, "") };
    const element = document.querySelector(selector);
    return {
      text: element ? pageMarkdown(element, "") : null,
    };
  },
  step: async (args) => {
    const result = await runStep(args.step as ActStep);
    const notes = takeRefNotes();
    if (!notes.length) return result;
    return {
      ...result,
      note: [...notes, result.note].filter(Boolean).join("; "),
    };
  },
  submits: (args) => submittingRef(args.step as ActStep),
  begin: async () => {
    await observeBeforeAct();
    beginChanges();
  },
  sameDocument: () => hasBaseline(),
  stepChanges: () => stepChanges(CHANGE_LIMITS.step),
  changes: (args) =>
    settledChanges(
      args.perStep === true ? CHANGE_LIMITS.step : CHANGE_LIMITS.whole,
    ),
  edits: (args) => runEdits((args.ops as EditOp[]) || []),
  noteCss: (args) => noteCss(String(args.css ?? "")),
  hasText: (args) => hasText(String(args.text || "")),
  prepareTrusted: (args) =>
    prepareTrustedInput(String(args.ref || ""), args.clear !== false),
  editableText: (args) => editableText(String(args.ref || "")),
  inputPoint: (args) =>
    inputPoint(String(args.ref || ""), {
      focus: args.focus === true,
      pointer: args.pointer === true,
      force: args.force === true,
      scroll: args.scroll !== false,
    }),
  searchResults: (args) => searchResults(requiredNumber(args, "limit")),
  box,
  framePoint: (args) =>
    framePoint({
      slot: args.slot as FrameSlot,
      x: Number(args.x),
      y: Number(args.y),
      force: args.force === true,
      test: args.test !== false,
    }),
  frameAt: (args) => frameAt(Number(args.x), Number(args.y)),
  frameIndex: () => ownFrameIndex(),
};

export type PageAgentReply =
  | {
      ok: true;
      value: unknown;
      refCounter: number;
      frameIndex: number;
      title: string;
      description: string;
      url: string;
    }
  | { ok: false; error: string; refError: boolean; refCounter: number };

export function installPageAgent() {
  const scope = globalThis as typeof globalThis & {
    __obaPageAgent?: (method: string, args: Args) => Promise<PageAgentReply>;
  };
  if (scope.__obaPageAgent) return;
  watchPage();
  scope.__obaPageAgent = async (method, args) => {
    raiseFloor(args?.refFloor);
    setRefFrame(args?.frameId);
    takeRefNotes();
    try {
      const run = methods[method];
      if (!run) throw new Error(`Unknown page method ${method}`);
      const value = await run(args || {});
      return {
        ok: true,
        value,
        refCounter: refCounter(),
        frameIndex: ownFrameIndex(),
        title: document.title,
        description: metaDescription(document),
        url: location.href,
      };
    } catch (error) {
      return {
        ok: false,
        error: errorMessage(error),
        refError: error instanceof RefError,
        refCounter: refCounter(),
      };
    }
  };
}
