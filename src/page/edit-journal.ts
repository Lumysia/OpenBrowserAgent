type Undo = () => void;

const journal: Array<Undo | { css: string }> = [];

export function recordUndo(undo: Undo) {
  journal.push(undo);
}

export function recordCss(css: string) {
  journal.push({ css });
}

export function undoAll() {
  const css: string[] = [];
  let undone = 0;
  for (const entry of journal.splice(0).reverse()) {
    if (typeof entry === "function") entry();
    else css.push(entry.css);
    undone++;
  }
  return { undone, css };
}

export function keepNodes(element: Element) {
  const nodes = Array.from(element.childNodes);
  return () => element.replaceChildren(...nodes);
}

export function keepPlace(node: Node) {
  const parent = node.parentNode;
  const next = node.nextSibling;
  return () => {
    if (parent)
      parent.insertBefore(node, next?.parentNode === parent ? next : null);
  };
}

export function keepAttribute(element: Element, name: string) {
  const value = element.getAttribute(name);
  return () =>
    value === null
      ? element.removeAttribute(name)
      : element.setAttribute(name, value);
}
