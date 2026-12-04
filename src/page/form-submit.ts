import type { ActStep } from "./actions";
import { refFor, resolveRef } from "./refs";

function submittedByClick(element: Element) {
  const control = element.closest("button, input");
  if (control instanceof HTMLButtonElement)
    return control.type === "submit" && !control.disabled ? control.form : null;
  if (
    control instanceof HTMLInputElement &&
    (control.type === "submit" || control.type === "image") &&
    !control.disabled
  )
    return control.form;
  return null;
}

function submittedByEnter(element: Element) {
  return (
    submittedByClick(element) ||
    (element instanceof HTMLInputElement ? element.form : null)
  );
}

function focused() {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement)
    element = element.shadowRoot.activeElement;
  return element && element !== document.body ? element : null;
}

function stepElement(step: ActStep & { x?: number; y?: number }) {
  if (step.ref) return resolveRef(step.ref);
  if (typeof step.x === "number" && typeof step.y === "number")
    return document.elementFromPoint(step.x, step.y);
  return step.action === "press" ? focused() : null;
}

const isEnter = (key: string | undefined) =>
  !!key && key.split("+").at(-1) === "Enter";

function submittedBy(step: ActStep, element: Element) {
  switch (step.action) {
    case "click":
      return submittedByClick(element);
    case "type":
      return step.submit === true ? submittedByEnter(element) : null;
    case "press":
      if (isEnter(step.key)) return submittedByEnter(element);
      return step.key === " " ? submittedByClick(element) : null;
  }
  return null;
}

export function submittingRef(step: ActStep & { x?: number; y?: number }) {
  const element = stepElement(step);
  return element && submittedBy(step, element) ? refFor(element) : null;
}
