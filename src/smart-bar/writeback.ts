import {
  restoreSelection,
  selectionIntact,
  type SelectionSnapshot,
} from "./selection";

export type WriteMode = "replace" | "insertBelow";

export function writeIntoSelection(
  snapshot: SelectionSnapshot,
  text: string,
  mode: WriteMode,
) {
  const { target } = snapshot;
  if (target.kind === "page" || !selectionIntact(snapshot)) return false;
  restoreSelection(snapshot);
  if (target.kind === "control") {
    const { element } = target;
    const insert = mode === "insertBelow" ? `\n${text}` : text;
    if (mode === "insertBelow")
      element.setSelectionRange(target.end, target.end);
    if (document.execCommand("insertText", false, insert)) return true;
    const start = mode === "insertBelow" ? target.end : target.start;
    element.setRangeText(insert, start, target.end, "end");
    element.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        inputType: "insertText",
        data: insert,
      }),
    );
    return true;
  }
  if (mode === "insertBelow") {
    getSelection()?.collapseToEnd();
    document.execCommand("insertParagraph");
  }
  if (document.execCommand("insertText", false, text)) return true;
  const range = getSelection()?.getRangeAt(0);
  if (!range) return false;
  range.deleteContents();
  range.insertNode(document.createTextNode(text));
  target.element.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      inputType: "insertText",
      data: text,
    }),
  );
  return true;
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyThroughEvent(text);
  }
}

function copyThroughEvent(text: string) {
  let copied = false;
  const write = (event: ClipboardEvent) => {
    if (!event.clipboardData) return;
    event.clipboardData.setData("text/plain", text);
    event.preventDefault();
    event.stopImmediatePropagation();
    copied = true;
  };
  addEventListener("copy", write, { capture: true, once: true });
  try {
    document.execCommand("copy");
  } finally {
    removeEventListener("copy", write, { capture: true });
  }
  return copied;
}
