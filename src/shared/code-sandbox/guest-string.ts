import type { QuickJSContext, QuickJSHandle } from "quickjs-emscripten-core";

export type Budget = { left: number; cut: boolean };

export function guestString(
  context: QuickJSContext,
  handle: QuickJSHandle,
  max: number,
): { text: string; cut: boolean } {
  const lengthHandle = context.getProp(handle, "length");
  const length = context.getNumber(lengthHandle);
  lengthHandle.dispose();
  if (length <= max) return { text: context.getString(handle), cut: false };
  const slice = context.getProp(handle, "slice");
  const start = context.newNumber(0);
  const end = context.newNumber(Math.max(0, max));
  const part = context.callFunction(slice, handle, start, end);
  for (const item of [slice, start, end]) item.dispose();
  if (part.error) {
    part.error.dispose();
    return { text: "", cut: true };
  }
  const text = context.getString(part.value);
  part.value.dispose();
  return { text, cut: true };
}
