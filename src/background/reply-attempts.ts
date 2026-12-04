import type {
  AssistantMessage,
  AssistantMessageEvent,
} from "@earendil-works/pi-ai";
import type { AssistantMessageEventStream } from "@earendil-works/pi-ai/utils/event-stream";

export const MID_STREAM_RESENDS = 2;
const RESEND_BASE_DELAY_MS = 1000;

export function resendDelayMs(resend: number) {
  return RESEND_BASE_DELAY_MS * 2 ** (resend - 1);
}

const replacing = new WeakSet<object>();

export function replacesEarlierAttempt(value: object) {
  return replacing.has(value);
}

export function replyEvents(output: AssistantMessageEventStream) {
  let started = false;
  let shown: AssistantMessage | undefined;
  let replacingShown = false;
  return {
    push(event: AssistantMessageEvent) {
      if (event.type === "start") {
        if (started) return;
        started = true;
      } else if (event.type === "error") {
        if (replacingShown && shown)
          event = {
            ...event,
            error: { ...event.error, content: [...shown.content] },
          };
      } else if (event.type === "done") {
        if (replacingShown) replacing.add(event.message);
      } else {
        if (replacingShown) replacing.add(event);
        replacingShown = false;
        shown = event.partial;
      }
      output.push(event);
    },
    resend() {
      replacingShown = shown !== undefined;
    },
    shown: () => shown,
  };
}
