import { isToolPartType, type ChatPart } from "../../src/shared/types";
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import {
  ToolDetailContent,
  ToolJson,
  ToolTitle,
  toolPartIcon,
  type ToolPartActions,
} from "./tool-detail";
import { ToolFoldCard } from "./tool-fold";
import { isPinnedTool, toolView } from "./tool-view";

export function ToolPart({
  part,
  runEnded = false,
  foldKey,
  ...actions
}: {
  part: ChatPart;
  runEnded?: boolean;
  foldKey: string;
} & ToolPartActions) {
  if (!isToolPartType(part.type)) return null;
  if (!isPinnedTool(part, runEnded))
    return (
      <ToolFoldCard
        key={foldKey}
        part={part}
        runEnded={runEnded}
        foldKey={foldKey}
        {...actions}
      />
    );
  return <ToolCard part={part} runEnded={runEnded} {...actions} />;
}

function ToolCard({
  part,
  runEnded,
  ...actions
}: { part: ChatPart; runEnded: boolean } & ToolPartActions) {
  const t = useMessages();
  const view = toolView(part, t, runEnded);
  return (
    <div className="tool-card" data-state={view.status}>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="ghost" className="tool-title tool-title-button">
            <span className="tool-icon">{toolPartIcon(view, part)}</span>
            <strong className="tool-title-text">
              <ToolTitle view={view} />
            </strong>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="tool-json-popover" align="start">
          <ToolJson view={view} part={part} />
        </PopoverContent>
      </Popover>
      <div className="tool-detail">
        <ToolDetailContent part={part} view={view} {...actions} />
      </div>
    </div>
  );
}
