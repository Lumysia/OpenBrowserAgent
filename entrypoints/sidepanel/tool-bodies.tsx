import { CornerDownRight } from "lucide-react";
import type { ComponentType } from "react";
import { TOOL_NAME } from "../../src/shared/tool-names";
import { DOWNLOAD_ACTION, downloadRecords } from "../../src/shared/downloads";
import {
  CHAT_PART_STATE,
  type ChatPart,
  type QuestionToolAnswer,
} from "../../src/shared/types";
import { Button } from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import { UI_STATE, stateWhen } from "../../src/ui/ui-state";
import { CapturedTabImage, GeneratedImage } from "./tool-media";
import {
  approvalQuestions,
  isApprovalPending,
  isQuestionPending,
} from "./question-state";
import { QuestionToolForm } from "./tool-question-form";

type ToolBodyProps = {
  part: ChatPart;
  loading: boolean;
  waiting: boolean;
  progress?: string;
  onSelectChat?: (chatId: string) => void;
  chatExists: (chatId: string) => boolean;
  onAnswerQuestion?: (
    toolCallId: string,
    answers: QuestionToolAnswer[],
  ) => void;
};

export type ToolCardKind = {
  Body?: ComponentType<ToolBodyProps>;
  below?: boolean;
  replacesDescription?: boolean;
  waiting?: (part: ChatPart, runEnded: boolean) => boolean;
  pinned?: (part: ChatPart, runEnded: boolean) => boolean;
};

const output = (part: ChatPart) =>
  (part.output || {}) as Record<string, unknown>;

const always = () => true;

const settled = (part: ChatPart) =>
  part.state === CHAT_PART_STATE.outputAvailable ||
  part.state === CHAT_PART_STATE.outputError;

export const APPROVAL_CARD_KIND: ToolCardKind = {
  Body: ({ part, waiting, onAnswerQuestion }) => (
    <QuestionToolForm
      part={{ ...part, input: { questions: approvalQuestions(part) } }}
      active={waiting}
      onSubmit={(answers) => onAnswerQuestion?.(part.id, answers)}
    />
  ),
  waiting: isApprovalPending,
  pinned: isApprovalPending,
};

export const TOOL_CARD_KINDS: Partial<Record<string, ToolCardKind>> = {
  [TOOL_NAME.generateImage]: {
    Body: ({ part, loading }) => (
      <GeneratedImage output={output(part)} loading={loading} />
    ),
    pinned: always,
  },
  [TOOL_NAME.screenshot]: {
    Body: ({ part }) => <CapturedTabImage output={output(part)} />,
  },
  [TOOL_NAME.ask]: {
    Body: ({ part, waiting, onAnswerQuestion }) => (
      <QuestionToolForm
        part={part}
        active={waiting}
        onSubmit={(answers) => onAnswerQuestion?.(part.id, answers)}
      />
    ),
    replacesDescription: true,
    waiting: isQuestionPending,
    pinned: always,
  },
  [TOOL_NAME.subAgent]: {
    Body: SubAgentBody,
    below: true,
    pinned: (part, runEnded) => !runEnded && !settled(part),
  },
  [TOOL_NAME.downloads]: {
    pinned: (part) =>
      output(part).action !== DOWNLOAD_ACTION.list &&
      downloadRecords(part.output).length > 0,
  },
  [TOOL_NAME.tasks]: {
    pinned: (part) => output(part).waitingForOk === true,
  },
};

function SubAgentBody({
  part,
  progress,
  chatExists,
  onSelectChat,
}: ToolBodyProps) {
  const t = useMessages();
  const chatId = String(output(part).childChatId || "").trim();
  const available = !!chatId && chatExists(chatId);
  return (
    <>
      <div
        className="tool-detail-slot"
        data-state={stateWhen(progress, UI_STATE.visible)}
        aria-hidden={!progress}
      >
        <div
          className="tool-description tool-detail-slot-content ui-selectable"
          key={progress}
        >
          {progress}
        </div>
      </div>
      {chatId && (
        <Button
          className="tool-subagent-link"
          variant="secondary"
          size="sm"
          disabled={!available}
          onClick={() => {
            if (available) onSelectChat?.(chatId);
          }}
        >
          <CornerDownRight size={14} />
          <span>{t.sidepanel.openSubAgentChat}</span>
        </Button>
      )}
    </>
  );
}
