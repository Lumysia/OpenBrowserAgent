import { errorMessage } from "../shared/error-message";
import { editingHost } from "../shared/dom-vocabulary";
import { compact } from "../shared/text";
import { clip } from "./dom";
import { parseKeyChord } from "../shared/keys";
import { click, drag, hover } from "./pointer-actions";
import { scroll } from "./scrolling";
import { FILE_PICKER_REFUSAL } from "../shared/file-picker";
import { upload, withoutFilePicker, type UploadFile } from "./file-inputs";
import { isFileInput } from "./snapshot-controls";
import { RefError, resolveRef } from "./refs";
import { shownFieldValue } from "./secret-field";
import {
  describe,
  failed,
  ok,
  QUOTE_MAX_CHARS,
  reveal,
  type StepResult,
} from "./step-result";

export type ActStep = {
  action: string;
  ref?: string;
  text?: string;
  key?: string;
  value?: string;
  to?: string;
  direction?: string;
  clear?: boolean;
  submit?: boolean;
  double?: boolean;
  force?: boolean;
  x?: number;
  y?: number;
  toX?: number;
  toY?: number;
  uploads?: UploadFile[];
};

function atPoint(x: unknown, y: unknown) {
  const element =
    Number.isFinite(x) && Number.isFinite(y)
      ? document.elementFromPoint(Number(x), Number(y))
      : null;
  if (!element) throw new RefError(`Nothing at ${x},${y} in the viewport.`);
  return element;
}

function target(step: ActStep) {
  return step.ref || step.x === undefined
    ? resolveRef(step.ref)
    : atPoint(step.x, step.y);
}

export function runStep(step: ActStep): StepResult | Promise<StepResult> {
  try {
    switch (step.action) {
      case "click": {
        const element = target(step);
        if (
          isFileInput(element) ||
          (element instanceof HTMLLabelElement &&
            !!element.control &&
            isFileInput(element.control))
        )
          return failed(`${describe(element)} ${FILE_PICKER_REFUSAL}`);
        return withoutFilePicker(() =>
          click(element, step.double === true, step.force === true),
        );
      }
      case "upload":
        return upload(target(step), step.uploads || []);
      case "type":
        return type(
          resolveRef(step.ref),
          step.text ?? "",
          step.clear !== false,
          step.submit === true,
        );
      case "press":
        return press(
          step.ref ? resolveRef(step.ref) : focused(),
          step.key || "Enter",
        );
      case "select":
        return select(resolveRef(step.ref), step.value ?? step.text ?? "");
      case "hover":
        return hover(target(step), step.force === true);
      case "scroll":
        return scroll(
          step.ref || step.x !== undefined ? target(step) : undefined,
          step.direction,
        );
      case "drag":
        return drag(
          target(step),
          step.to || step.toX === undefined
            ? resolveRef(step.to)
            : atPoint(step.toX, step.toY),
          step.force === true,
        );
      default:
        return failed(
          `Unknown action "${step.action}". Use click, type, press, select, hover, scroll, drag, upload or wait.`,
        );
    }
  } catch (error) {
    if (error instanceof RefError) return failed(error.message);
    return failed(errorMessage(error));
  }
}

function focused() {
  const active = document.activeElement;
  return active instanceof HTMLElement ? active : document.body;
}

function setNativeValue(
  element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
  value: string,
) {
  Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(element),
    "value",
  )!.set!.call(element, value);
  element.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      composed: true,
      data: value,
      inputType: "insertText",
    }),
  );
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function type(
  element: Element,
  text: string,
  clear: boolean,
  submit: boolean,
): StepResult | Promise<StepResult> {
  reveal(element);
  if (element instanceof HTMLSelectElement)
    return failed(
      `${describe(element)} is a select. Use action "select" with the option text.`,
    );
  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
  ) {
    if (element.disabled || element.readOnly)
      return failed(`${describe(element)} is not editable.`);
    element.focus({ preventScroll: true });
    const next = clear ? text : element.value + text;
    setNativeValue(element, next);
    const rejected =
      element.type === "number"
        ? next.trim() !== "" && element.value === ""
        : element.value !== next;
    if (rejected)
      return failed(
        `${describe(element)} did not accept the text (value is now "${clip(shownFieldValue(element, element.value), QUOTE_MAX_CHARS)}").`,
      );
    return submit ? press(element, "Enter") : ok();
  }
  const host = editingHost(element);
  if (!host)
    return failed(
      `${describe(element)} is not a text field. Use the ref of a textbox (snapshot or find shows them).`,
    );
  return typeInEditor(host, text, clear, submit);
}

async function typeInEditor(
  host: HTMLElement,
  text: string,
  clear: boolean,
  submit: boolean,
): Promise<StepResult> {
  host.focus({ preventScroll: true });
  selectContents(host, clear);
  await nextTask();
  const handled = !host.dispatchEvent(
    new InputEvent("beforeinput", {
      bubbles: true,
      cancelable: true,
      composed: true,
      inputType: "insertText",
      data: text,
    }),
  );
  const inserted = handled || document.execCommand("insertText", false, text);
  await nextTask();
  if (inserted && compact(host.innerText).includes(compact(text)))
    return submit ? press(host, "Enter") : ok();
  if (handled && !clear)
    return failed(
      `${describe(host)} did not show the text. Take a snapshot to see what it holds.`,
    );
  return { ok: false, trusted: true };
}

function selectContents(host: HTMLElement, clear: boolean) {
  const range = document.createRange();
  range.selectNodeContents(host);
  if (!clear) range.collapse(false);
  getSelection()?.removeAllRanges();
  getSelection()?.addRange(range);
}

function nextTask() {
  return new Promise<void>((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => resolve();
    channel.port2.postMessage(undefined);
  });
}

export function prepareTrustedInput(ref: string, clear: boolean) {
  const element = resolveRef(ref);
  reveal(element);
  const host = editingHost(element) || (element as HTMLElement);
  host.focus({ preventScroll: true });
  selectContents(host, clear);
}

export function editableText(ref: string) {
  const element = resolveRef(ref);
  const host = editingHost(element) || element;
  return compact((host as HTMLElement).innerText);
}

function press(element: Element, combo: string): StepResult {
  const chord = parseKeyChord(combo);
  const { key } = chord;
  const init = {
    key,
    code: chord.code,
    keyCode: chord.keyCode,
    which: chord.keyCode,
    bubbles: true,
    cancelable: true,
    composed: true,
    ctrlKey: chord.modifiers.has("control"),
    shiftKey: chord.modifiers.has("shift"),
    altKey: chord.modifiers.has("alt"),
    metaKey: chord.modifiers.has("meta"),
  };
  if (element instanceof HTMLElement) element.focus({ preventScroll: true });
  const down = new KeyboardEvent("keydown", init);
  element.dispatchEvent(down);
  if (init.key.length === 1 || init.key === "Enter")
    element.dispatchEvent(new KeyboardEvent("keypress", init));
  element.dispatchEvent(
    new KeyboardEvent("keyup", { ...init, cancelable: false }),
  );
  if (down.defaultPrevented) return ok();
  const modifier = init.ctrlKey || init.metaKey;
  if (
    modifier &&
    key.toLowerCase() === "a" &&
    (element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement)
  )
    element.select();
  else if (
    init.key === "Enter" &&
    element instanceof HTMLInputElement &&
    element.form
  )
    element.form.requestSubmit();
  else if (
    (init.key === "Enter" || init.key === " ") &&
    (element instanceof HTMLButtonElement ||
      element instanceof HTMLAnchorElement ||
      element.localName === "summary")
  )
    (element as HTMLElement).click();
  else if (
    init.key === " " &&
    element instanceof HTMLInputElement &&
    ["checkbox", "radio"].includes(element.type)
  )
    element.click();
  return ok();
}

function select(element: Element, wanted: string): StepResult {
  if (!(element instanceof HTMLSelectElement))
    return failed(
      `${describe(element)} is not a native select. Click it to open it, then click the option (find gives its ref).`,
    );
  const target = compact(wanted).toLowerCase();
  const options = Array.from(element.options);
  const option =
    options.find((item) => item.value === wanted) ||
    options.find((item) => compact(item.text).toLowerCase() === target) ||
    options.find((item) => compact(item.text).toLowerCase().includes(target));
  if (!option)
    return failed(
      `No option matching "${wanted}" in ${describe(element)}. Use find with part of the option text to see the options.`,
    );
  reveal(element);
  element.focus({ preventScroll: true });
  setNativeValue(element, option.value);
  return ok(`selected "${compact(option.text)}"`);
}

export function hasText(text: string) {
  return (document.body?.innerText || "")
    .toLowerCase()
    .includes(text.toLowerCase());
}
