import { areCdpAvailable } from "../../shared/runtime-capabilities";
import { errorMessage } from "../../shared/error-message";
import { withCdp } from "../cdp";
import { callMainWorld, PageError } from "../page-agent";
import { NO_DEBUGGER, type Step, type StepOutcome } from "./act-steps";

type DialogRecord = { type: string; message: string; answer: string };

export function dialogAnswer(step: Step) {
  return step.value === "dismiss" ? "dismiss" : "accept";
}

export async function watchDialogs(tabId: number, signal?: AbortSignal) {
  await callMainWorld(
    tabId,
    () => {
      const page = window as unknown as Record<string, unknown> & {
        __obaDialogs?: unknown;
      };
      if (page.__obaDialogs) return;
      const state = {
        seen: [] as DialogRecord[],
        accept: false,
        text: null as string | null,
        originals: {
          alert: page.alert,
          confirm: page.confirm,
          prompt: page.prompt,
        },
      };
      page.__obaDialogs = state;
      const note = (type: string, message: unknown, answer: string) =>
        state.seen.push({
          type,
          message: String(message ?? "").slice(0, 300),
          answer,
        });
      page.alert = (message: unknown) => note("alert", message, "closed");
      page.confirm = (message: unknown) => {
        note("confirm", message, state.accept ? "accepted" : "dismissed");
        return state.accept;
      };
      page.prompt = (message: unknown, value: unknown) => {
        const text = state.accept ? (state.text ?? String(value ?? "")) : null;
        note(
          "prompt",
          message,
          text === null ? "dismissed" : `answered "${text}"`,
        );
        return text;
      };
    },
    [],
    signal,
  );
}

export async function endDialogs(tabId: number) {
  const seen = await callMainWorld(tabId, () => {
    const page = window as unknown as Record<string, unknown> & {
      __obaDialogs?: { seen: DialogRecord[]; originals: object };
    };
    const state = page.__obaDialogs;
    if (!state) return [];
    Object.assign(page, state.originals);
    delete page.__obaDialogs;
    return state.seen;
  }, []).catch(() => [] as DialogRecord[][]);
  return seen.flat();
}

export function dialogLines(seen: DialogRecord[], answered: boolean) {
  if (!seen.length) return [];
  const lines = seen.map(
    (dialog) => `Dialog ${dialog.type} "${dialog.message}": ${dialog.answer}.`,
  );
  if (!answered && seen.some((dialog) => dialog.answer === "dismissed"))
    lines.push(
      'To accept it, run the steps again with {action:"dialog", value:"accept"} before the step that opens it.',
    );
  return lines;
}

export async function dialogStep(
  tabId: number,
  step: Step,
  signal?: AbortSignal,
): Promise<StepOutcome> {
  const accept = dialogAnswer(step) === "accept";
  const text = step.text === undefined ? null : String(step.text);
  try {
    const frames = await callMainWorld(
      tabId,
      (accept: boolean, text: string | null) => {
        const state = (
          window as unknown as {
            __obaDialogs?: { accept: boolean; text: string | null };
          }
        ).__obaDialogs;
        if (!state) return false;
        state.accept = accept;
        state.text = text;
        return true;
      },
      [accept, text],
      signal,
    );
    if (frames.some(Boolean))
      return { note: `later dialogs are ${accept ? "accepted" : "dismissed"}` };
  } catch (error) {
    if (!(error instanceof PageError)) throw error;
  }
  return answerOpenDialog(tabId, accept, text, signal);
}

async function answerOpenDialog(
  tabId: number,
  accept: boolean,
  text: string | null,
  signal?: AbortSignal,
): Promise<StepOutcome> {
  if (!areCdpAvailable())
    return {
      error: `A dialog blocks tab ${tabId}. ${NO_DEBUGGER} Ask the user to close it.`,
    };
  try {
    await withCdp(
      { tabId },
      (send) =>
        send("Page.handleJavaScriptDialog", {
          accept,
          ...(text === null ? {} : { promptText: text }),
        }),
      signal,
    );
    return { note: `the open dialog was ${accept ? "accepted" : "dismissed"}` };
  } catch (error) {
    signal?.throwIfAborted();
    return {
      error: `The open dialog in tab ${tabId} could not be answered (${errorMessage(error)}). Ask the user to close it.`,
    };
  }
}
