import { editingHost } from "../shared/dom-vocabulary";

type TextControl = HTMLInputElement | HTMLTextAreaElement;

type SelectionTarget =
  | { kind: "page"; range: Range }
  | {
      kind: "control";
      element: TextControl;
      start: number;
      end: number;
      value: string;
    }
  | {
      kind: "editable";
      element: HTMLElement;
      range: Range;
      rangeText: string;
    };

export type Point = { x: number; y: number };

type SelectionContext = {
  before: string;
  after: string;
  pageTitle?: string;
};

export type SelectionSnapshot = {
  text: string;
  target: SelectionTarget;
  pointOffset?: Point;
};

export type Rect = { left: number; top: number; right: number; bottom: number };

const TEXT_INPUT_TYPES = new Set(["text", "search", "url", "tel"]);

const INTERACTIVE =
  "button, [role=button], a[href], select, summary, label, video, audio";

export function isEditableSnapshot(snapshot: SelectionSnapshot) {
  return snapshot.target.kind !== "page";
}

export function readSelection(
  target: EventTarget | null,
  point: Point | undefined,
): SelectionSnapshot | undefined {
  const active = deepActiveElement();
  if (active instanceof HTMLInputElement && active.type === "password")
    return undefined;
  if (isTextControl(active)) {
    if (target instanceof Node && !active.contains(target)) return undefined;
    const { selectionStart: start, selectionEnd: end } = active;
    if (start === null || end === null || start === end) return undefined;
    const { value } = active;
    const text = value.slice(start, end);
    if (!text.trim()) return undefined;
    return withPoint(
      {
        text,
        target: { kind: "control", element: active, start, end, value },
      },
      point,
    );
  }
  const selection = getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return undefined;
  const text = selection.toString();
  if (!text.trim()) return undefined;
  const range = selection.getRangeAt(0).cloneRange();
  if (!isShown(range)) return undefined;
  if (
    target instanceof Element &&
    target.closest(INTERACTIVE) &&
    !range.intersectsNode(target)
  )
    return undefined;
  const host = editingHost(range.commonAncestorContainer);
  return withPoint(
    {
      text,
      target: host
        ? {
            kind: "editable",
            element: host,
            range,
            rangeText: range.toString(),
          }
        : { kind: "page", range },
    },
    point,
  );
}

const SHOWN_MIN_PX = 2;

function isShown(range: Range) {
  return Array.from(range.getClientRects()).some(
    (rect) =>
      rect.width >= SHOWN_MIN_PX &&
      rect.height >= SHOWN_MIN_PX &&
      rect.bottom > 0 &&
      rect.right > 0 &&
      rect.top < innerHeight &&
      rect.left < innerWidth,
  );
}

const CONTEXT_CHARS = 500;
const PAGE_TITLE_MAX_CHARS = 200;

const NOT_TEXT =
  "script, style, noscript, template, textarea, [hidden], [aria-hidden='true']";

export function selectionContext({
  target,
}: SelectionSnapshot): SelectionContext {
  if (target.kind === "control") {
    const { value, start, end } = target;
    return pageContext(
      value.slice(Math.max(0, start - CONTEXT_CHARS), start),
      value.slice(end, end + CONTEXT_CHARS),
    );
  }
  const { range } = target;
  return pageContext(
    textBeside(range.startContainer, range.startOffset, true),
    textBeside(range.endContainer, range.endOffset, false),
  );
}

function textBeside(node: Node, offset: number, before: boolean) {
  const root = document.body || document.documentElement;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (text) =>
      text.parentElement?.closest(NOT_TEXT)
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  const parts: string[] = [];
  let length = 0;
  const add = (text: string) => {
    parts.push(text);
    length += text.length;
  };
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent || "";
    add(before ? text.slice(0, offset) : text.slice(offset));
    walker.currentNode = node;
  } else {
    const child = node.childNodes[before ? offset - 1 : offset];
    if (child) {
      walker.currentNode = child;
      if (before) {
        let last: Node | null = child;
        while (last?.lastChild) last = last.lastChild;
        walker.currentNode = last || child;
        if (walker.currentNode.nodeType === Node.TEXT_NODE)
          add(walker.currentNode.textContent || "");
      } else {
        walker.currentNode = child;
        if (child.nodeType === Node.TEXT_NODE) add(child.textContent || "");
      }
    } else walker.currentNode = node;
  }
  while (length < CONTEXT_CHARS) {
    const next = before ? walker.previousNode() : walker.nextNode();
    if (!next) break;
    if (next.nodeType === Node.TEXT_NODE) add(next.textContent || "");
  }
  const text = (before ? parts.reverse() : parts).join("");
  return before ? text.slice(-CONTEXT_CHARS) : text.slice(0, CONTEXT_CHARS);
}

function pageContext(before: string, after: string): SelectionContext {
  const squeeze = (text: string) => text.replace(/\s+/g, " ");
  return {
    before: squeeze(before),
    after: squeeze(after),
    pageTitle:
      document.title.trim().slice(0, PAGE_TITLE_MAX_CHARS) || undefined,
  };
}

export function selectionLanguage({ target }: SelectionSnapshot) {
  const node =
    target.kind === "control" ? target.element : target.range.startContainer;
  const element = node instanceof Element ? node : node.parentElement;
  return element?.closest("[lang]")?.getAttribute("lang") || undefined;
}

function withPoint(snapshot: SelectionSnapshot, point: Point | undefined) {
  const rect = point && selectionRect(snapshot);
  return rect
    ? {
        ...snapshot,
        pointOffset: { x: point.x - rect.left, y: point.y - rect.top },
      }
    : snapshot;
}

export function selectionRect(snapshot: SelectionSnapshot): Rect | undefined {
  const { target } = snapshot;
  if (target.kind === "control") {
    if (!target.element.isConnected) return undefined;
    return target.element.getBoundingClientRect();
  }
  const rect = target.range.getBoundingClientRect();
  if (rect.width || rect.height) return rect;
  const container = target.range.commonAncestorContainer;
  const element =
    container instanceof Element ? container : container.parentElement;
  return element?.isConnected ? element.getBoundingClientRect() : undefined;
}

export function selectionIntact(snapshot: SelectionSnapshot) {
  const { target } = snapshot;
  if (target.kind === "page") return false;
  if (!target.element.isConnected) return false;
  if (target.kind === "control") return target.element.value === target.value;
  return target.range.toString() === target.rangeText;
}

export function restoreSelection(snapshot: SelectionSnapshot) {
  const { target } = snapshot;
  if (target.kind === "control") {
    target.element.focus({ preventScroll: true });
    target.element.setSelectionRange(target.start, target.end);
    return;
  }
  if (target.kind === "editable") target.element.focus({ preventScroll: true });
  const selection = getSelection();
  selection?.removeAllRanges();
  selection?.addRange(target.range);
}

function deepActiveElement() {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement)
    active = active.shadowRoot.activeElement;
  return active;
}

function isTextControl(element: Element | null): element is TextControl {
  if (element instanceof HTMLTextAreaElement) return true;
  return (
    element instanceof HTMLInputElement &&
    TEXT_INPUT_TYPES.has(element.type || "text")
  );
}
