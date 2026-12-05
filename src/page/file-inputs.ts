import { base64ToBytes } from "../shared/binary";
import { isFileInput } from "./snapshot-controls";
import { describe, failed, ok, type StepResult } from "./step-result";

export type UploadFile = { name: string; type: string; base64: string };

export const FILE_PICKER_REFUSAL =
  "opens the system file picker on the user's screen, which the agent cannot use. Use the upload action with files on this element instead.";

export function fileInputOf(element: Element): HTMLInputElement | undefined {
  if (isFileInput(element)) return element;
  if (element instanceof HTMLLabelElement && element.control)
    return isFileInput(element.control) ? element.control : undefined;
  const inside = element.querySelector("input[type=file]");
  return inside instanceof HTMLInputElement ? inside : undefined;
}

let pickerGuard:
  { blocked: boolean; listener: (event: Event) => void } | undefined;

export function armFilePickerGuard() {
  disarmFilePickerGuard();
  const guard = {
    blocked: false,
    listener: (event: Event) => {
      if (!(event.target instanceof Element) || !isFileInput(event.target))
        return;
      event.preventDefault();
      guard.blocked = true;
    },
  };
  pickerGuard = guard;
  addEventListener("click", guard.listener, true);
}

export function disarmFilePickerGuard() {
  const guard = pickerGuard;
  pickerGuard = undefined;
  if (!guard) return { blocked: false };
  removeEventListener("click", guard.listener, true);
  return { blocked: guard.blocked };
}

export function filePickerGuardOutcome() {
  return disarmFilePickerGuard().blocked
    ? { error: `This click ${FILE_PICKER_REFUSAL}` }
    : {};
}

export function withoutFilePicker(act: () => StepResult): StepResult {
  armFilePickerGuard();
  try {
    const result = act();
    return disarmFilePickerGuard().blocked
      ? failed(`This click ${FILE_PICKER_REFUSAL}`)
      : result;
  } finally {
    disarmFilePickerGuard();
  }
}

export function upload(element: Element, files: UploadFile[]): StepResult {
  const input = fileInputOf(element);
  if (!input)
    return failed(
      `${describe(element)} is not a file input. Use the ref of the file input (snapshot shows "file input").`,
    );
  if (input.disabled) return failed(`${describe(input)} is disabled.`);
  if (files.length > 1 && !input.multiple)
    return failed(`${describe(input)} takes one file.`);
  const transfer = new DataTransfer();
  for (const file of files)
    transfer.items.add(
      new File(
        [base64ToBytes(file.base64) as Uint8Array<ArrayBuffer>],
        file.name,
        {
          type: file.type,
        },
      ),
    );
  input.files = transfer.files;
  input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
  return ok(`chose ${files.map((file) => file.name).join(", ")}`);
}
