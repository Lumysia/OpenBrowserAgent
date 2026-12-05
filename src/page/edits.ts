import { REF_SOURCE } from "../shared/page-refs";
import { errorMessage } from "../shared/error-message";
import { compact } from "../shared/text";
import {
  keepAttribute,
  keepNodes,
  keepPlace,
  recordCss,
  recordUndo,
  undoAll,
} from "./edit-journal";
import {
  checkAttribute,
  checkTag,
  SAFE_TAGS,
  sanitizeMarkup,
  URL_ATTRIBUTES,
} from "./edit-markup";
import { refFor, resolveRef } from "./refs";

export type EditOp = {
  op: string;
  ref?: string;
  text?: string;
  html?: string;
  position?: string;
  tag?: string;
  name?: string;
  value?: string;
};

type EditResult = {
  applied: number;
  inserted: string[];
  removed: string[];
  reverted: number;
  revertedCss: string[];
  error?: string;
};

export function runEdits(ops: EditOp[]): EditResult {
  const result: EditResult = {
    applied: 0,
    inserted: [],
    removed: [],
    reverted: 0,
    revertedCss: [],
  };
  for (const [index, op] of ops.entries()) {
    try {
      apply(op, result);
      result.applied++;
    } catch (error) {
      return {
        ...result,
        error: `Edit ${index + 1} (${op.op}${op.ref ? ` ${op.ref}` : ""}) failed: ${errorMessage(error)}`,
      };
    }
  }
  return result;
}

export function noteCss(css: string) {
  recordCss(css);
}

function apply(op: EditOp, result: EditResult) {
  if (op.op === "revert") {
    const { undone, css } = undoAll();
    result.reverted += undone;
    result.revertedCss.push(...css);
    return;
  }
  const element = resolveRef(op.ref);
  switch (op.op) {
    case "setText":
      recordUndo(keepNodes(element));
      setText(element, op.text ?? "");
      return;
    case "insert": {
      const node = insert(element, op, result.removed);
      recordUndo(() => node.remove());
      result.inserted.push(refFor(node));
      return;
    }
    case "remove":
      recordUndo(keepPlace(element));
      element.remove();
      return;
    case "setAttribute": {
      const name = (op.name || "").trim();
      if (!name) throw new Error("name is required.");
      checkAttribute(name, op.value ?? "");
      if (URL_ATTRIBUTES.has(name.toLowerCase())) checkTag(element.localName);
      recordUndo(keepAttribute(element, name));
      element.setAttribute(name, op.value ?? "");
      return;
    }
    case "removeAttribute": {
      const name = (op.name || "").trim();
      recordUndo(keepAttribute(element, name));
      element.removeAttribute(name);
      return;
    }
    case "style":
      if (!(element instanceof HTMLElement || element instanceof SVGElement))
        throw new Error("This element has no inline style.");
      recordUndo(keepAttribute(element, "style"));
      element.style.cssText = [element.style.cssText, op.value || ""]
        .filter(Boolean)
        .join("; ");
      return;
    default:
      throw new Error(
        `Unknown op "${op.op}". Use setText, insert, remove, setAttribute, removeAttribute, style, css or revert.`,
      );
  }
}

function setText(element: Element, text: string) {
  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement
  )
    throw new Error("This is a form field. Use act with a type step.");
  if ((element as HTMLElement).isContentEditable)
    throw new Error("This is an editor. Use act with a type step.");
  const nodes: Node[] = [];
  const pattern = new RegExp(
    String.raw`\[((?:[^[\]]|\[[^\]]*\])*)\]\((${REF_SOURCE})\)`,
    "g",
  );
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    let child: Element | undefined;
    try {
      child = resolveRef(match[2]);
    } catch {
      child = undefined;
    }
    if (!child || !element.contains(child) || child === element) continue;
    recordUndo(keepPlace(child));
    recordUndo(keepNodes(child));
    if (match.index! > last)
      nodes.push(document.createTextNode(text.slice(last, match.index)));
    child.textContent = match[1];
    nodes.push(child);
    last = match.index! + match[0].length;
  }
  if (last < text.length) nodes.push(document.createTextNode(text.slice(last)));
  element.replaceChildren(...nodes);
}

function insert(element: Element, op: EditOp, removed: string[]) {
  const position = op.position || "after";
  const sibling = position === "before" || position === "after";
  let node: Element;
  if (op.html) {
    const template = document.createElement("template");
    template.innerHTML = op.html;
    const stripped = sanitizeMarkup(template.content);
    removed.push(...stripped);
    if (
      !template.content.children.length &&
      !compact(template.content.textContent)
    )
      throw new Error(
        `Nothing is left to insert after removing ${stripped.join(", ")}.`,
      );
    const tag = op.tag || "div";
    checkTag(tag);
    const wrapper = document.createElement(tag);
    wrapper.append(document.importNode(template.content, true));
    node =
      wrapper.childElementCount === 1 && !compact(textOutside(wrapper))
        ? wrapper.firstElementChild!
        : wrapper;
  } else {
    const tag =
      op.tag ||
      (sibling && SAFE_TAGS.has(element.localName)
        ? element.localName
        : "span");
    checkTag(tag);
    node = document.createElement(tag);
    if (sibling && tag === element.localName && element.className)
      node.className = element.className;
    node.textContent = op.text ?? "";
  }
  node.setAttribute("data-oba-inserted", "");
  if (position === "before") element.before(node);
  else if (position === "after") element.after(node);
  else if (position === "prepend") element.prepend(node);
  else if (position === "append") element.append(node);
  else
    throw new Error(
      `Unknown position "${position}". Use before, after, prepend or append.`,
    );
  return node;
}

function textOutside(wrapper: Element) {
  return Array.from(wrapper.childNodes)
    .filter((child) => child.nodeType === Node.TEXT_NODE)
    .map((child) => child.textContent)
    .join("");
}
