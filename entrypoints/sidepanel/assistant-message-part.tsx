import { Brain } from "lucide-react";
import type { ReactNode } from "react";
import { STREAM_RENDER_THROTTLE_MS } from "../../src/shared/config";
import type {
  ChatMessage,
  ChatPart,
  ChatSource,
  QuestionToolAnswer,
} from "../../src/shared/types";
import { isToolPartType } from "../../src/shared/types";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "../../src/ui/components";
import { MarkdownContent } from "./markdown-content";
import { AnswerFooter } from "./answer-footer";
import { ToolPart } from "./tool-part";
import { foldStateKey } from "./use-fold-state";
import { useThrottledText } from "./use-throttled-text";
import { cn } from "../../src/ui/utils";
import { useMessages } from "../../src/ui/messages";

export const NO_SOURCES: ChatSource[] = [];

function AssistantSummaryCard({ part }: { part: ChatPart }) {
  const t = useMessages();
  const failed = !!part.error;
  return (
    <div
      className={cn(
        "tool-card",
        failed ? "error" : "done",
        "context-summary-card",
      )}
    >
      <div className="tool-title">
        <span className="tool-icon">
          <Brain />
        </span>
        <strong className="tool-title-text">
          {failed
            ? t.sidepanel.contextSummaryFailedTitle
            : t.sidepanel.contextSummaryTitle}
        </strong>
      </div>
      <div className="tool-detail">
        <div className="tool-detail-content">
          <div className="tool-description context-summary-description">
            {failed
              ? t.sidepanel.contextSummaryFailedDescription
              : t.sidepanel.contextSummaryDescription}
          </div>
          <pre className="context-summary-text ui-selectable">
            {(part.error || part.text || "").trim()}
          </pre>
        </div>
      </div>
    </div>
  );
}

export function AssistantPart({
  part,
  sources,
  onFork,
  message,
  onSelectChat,
  chatExists,
  onAnswerQuestion,
  runEnded,
  footer,
}: {
  part: ChatPart;
  sources: ChatSource[];
  onFork?: () => void;
  message: ChatMessage;
  onSelectChat?: (chatId: string) => void;
  chatExists: (chatId: string) => boolean;
  onAnswerQuestion?: (
    toolCallId: string,
    answers: QuestionToolAnswer[],
  ) => void;
  runEnded: boolean;
  footer?: ReactNode;
}) {
  if (isToolPartType(part.type))
    return (
      <ToolPart
        part={part}
        runEnded={runEnded}
        foldKey={foldStateKey(message.id, part.id)}
        onSelectChat={onSelectChat}
        chatExists={chatExists}
        onAnswerQuestion={onAnswerQuestion}
      />
    );
  if (part.type === "reasoning" && part.text?.trim())
    return <AssistantReasoning text={part.text} />;
  if (part.type === "summary" && (part.text?.trim() || part.error))
    return <AssistantSummaryCard part={part} />;
  if (part.type === "text" && part.text?.trim())
    return (
      <AssistantText
        text={part.text}
        sources={sources}
        onFork={onFork}
        hideActions={!runEnded}
        footer={footer}
      />
    );
  return null;
}

function AssistantReasoning({ text }: { text: string }) {
  const t = useMessages();
  const { text: displayText } = useThrottledText(
    text,
    STREAM_RENDER_THROTTLE_MS,
  );
  const streaming = displayText.length < text.length;
  return (
    <Accordion type="single" collapsible className="assistant-reasoning">
      <AccordionItem value="reasoning">
        <AccordionTrigger className="assistant-reasoning-trigger">
          <span>
            <Brain size={14} />
            {t.sidepanel.runInfo.reasoning}
          </span>
        </AccordionTrigger>
        <AccordionContent>
          <div
            className={cn(
              "assistant-reasoning-body ui-selectable",
              streaming && "streaming",
            )}
          >
            {displayText}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

export function AssistantText({
  text,
  sources = NO_SOURCES,
  onFork,
  hideActions = false,
  footer,
}: {
  text: string;
  sources?: ChatSource[];
  onFork?: () => void;
  hideActions?: boolean;
  footer?: ReactNode;
}) {
  const { text: displayText, animatedFrom } = useThrottledText(
    text,
    STREAM_RENDER_THROTTLE_MS,
  );
  const streaming = displayText.length < text.length;
  const outputSettled = !hideActions && !streaming;

  return (
    <div className={cn("assistant-text", streaming && "streaming")}>
      <MarkdownContent
        text={displayText}
        sources={sources}
        streaming={streaming}
        settled={outputSettled}
        animatedFrom={animatedFrom}
      />
      {outputSettled &&
        (footer === undefined ? (
          <AnswerFooter text={text} onFork={onFork} />
        ) : (
          footer
        ))}
    </div>
  );
}
