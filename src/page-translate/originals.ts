type Swapped = { original: string; ours: string };

const swapped = new WeakMap<Text, Swapped>();
let count = 0;

export function setSwapped(node: Text, original: string, ours: string) {
  if (!swapped.has(node)) count++;
  swapped.set(node, { original, ours });
}

export function restoreSwapped(node: Text) {
  const entry = swapped.get(node);
  if (!entry) return false;
  forgetSwapped(node);
  if (node.data !== entry.ours) return false;
  node.data = entry.original;
  return true;
}

export function forgetSwapped(node: Text) {
  if (swapped.delete(node)) count--;
}

export function originalText(node: Text) {
  if (!count) return node.data;
  const entry = swapped.get(node);
  return entry && node.data === entry.ours ? entry.original : node.data;
}

export function originalContent(node: Node): string {
  if (!count) return node.textContent || "";
  if (node.nodeType === 3) return originalText(node as Text);
  if (node.nodeType !== 1 && node.nodeType !== 11) return "";
  let text = "";
  for (const child of node.childNodes) text += originalContent(child);
  return text;
}
