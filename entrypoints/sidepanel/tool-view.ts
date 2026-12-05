import type { Messages } from "../../src/shared/i18n";
import {
  CHAT_PART_STATE,
  toolNameFromPartType,
  type ChatPart,
  type ToolPartType,
} from "../../src/shared/types";
import { UI_STATE } from "../../src/ui/ui-state";
import { savedDownloads } from "./download-tool-display";
import { APPROVAL_CARD_KIND, TOOL_CARD_KINDS } from "./tool-bodies";
import { isApprovalPending } from "./question-state";
import { toolDisplay } from "./tool-part-detail";

export function toolPartName(part: ChatPart) {
  return part.toolName || toolNameFromPartType(part.type as ToolPartType);
}

export function toolView(part: ChatPart, t: Messages, runEnded: boolean) {
  const name = toolPartName(part);
  const display = toolDisplay(name, part, t, runEnded);
  const kind =
    TOOL_CARD_KINDS[name] ??
    (isApprovalPending(part, runEnded) ? APPROVAL_CARD_KIND : undefined);
  const waiting = !!kind?.waiting?.(part, runEnded);
  const loading =
    waiting ||
    (!runEnded &&
      (part.state === CHAT_PART_STATE.streaming ||
        part.state === CHAT_PART_STATE.inputStreaming ||
        part.state === CHAT_PART_STATE.inputAvailable));
  const isDone =
    part.state === CHAT_PART_STATE.outputAvailable ||
    part.state === CHAT_PART_STATE.done ||
    (runEnded && part.state === CHAT_PART_STATE.inputAvailable);
  const status = loading
    ? UI_STATE.loading
    : display.failed
      ? UI_STATE.error
      : isDone
        ? UI_STATE.done
        : UI_STATE.idle;
  return { ...display, name, kind, waiting, loading, status };
}

export type ToolView = ReturnType<typeof toolView>;

export function isPinnedTool(part: ChatPart, runEnded: boolean) {
  return (
    !!TOOL_CARD_KINDS[toolPartName(part)]?.pinned?.(part, runEnded) ||
    isApprovalPending(part, runEnded) ||
    savedDownloads(part.output).length > 0
  );
}
