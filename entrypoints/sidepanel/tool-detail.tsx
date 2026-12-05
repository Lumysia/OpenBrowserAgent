import type { ChatPart, QuestionToolAnswer } from "../../src/shared/types";
import { useMessages } from "../../src/ui/messages";
import { DownloadReferences } from "./download-tool-display";
import { toolIcon } from "./tool-icons";
import { toolJsonDetail } from "./tool-part-detail";
import { ToolReferenceButton } from "./tool-references";
import type { ToolView } from "./tool-view";

export type ToolPartActions = {
  onSelectChat?: (chatId: string) => void;
  chatExists: (chatId: string) => boolean;
  onAnswerQuestion?: (
    toolCallId: string,
    answers: QuestionToolAnswer[],
  ) => void;
};

export function toolPartIcon(view: ToolView, part: ChatPart) {
  return toolIcon(view.name, (part.input || {}) as Record<string, unknown>);
}

export function ToolTitle({ view }: { view: ToolView }) {
  return view.loading ? (
    <span className="shiny-text">{view.title}</span>
  ) : (
    view.title
  );
}

export function ToolJson({ view, part }: { view: ToolView; part: ChatPart }) {
  return (
    <pre className="ui-code-surface ui-selectable">
      {toolJsonDetail(view.name, part)}
    </pre>
  );
}

export function ToolDetailContent({
  part,
  view,
  ...actions
}: { part: ChatPart; view: ToolView } & ToolPartActions) {
  const { kind, description, references } = view;
  const body = kind?.Body && (
    <kind.Body
      part={part}
      loading={view.loading}
      waiting={view.waiting}
      progress={view.subAgentProgress}
      {...actions}
    />
  );
  return (
    <div className="tool-detail-content">
      {!kind?.below && body}
      {description && !kind?.replacesDescription && (
        <div className="tool-description ui-selectable">{description}</div>
      )}
      {kind?.below && body}
      <DownloadReferences output={part.output} />
      {!!references.length && (
        <div className="tool-references">
          {references.map((reference, index) => (
            <ToolReferenceButton
              key={reference.title}
              reference={reference}
              index={index}
            />
          ))}
        </div>
      )}
    </div>
  );
}
