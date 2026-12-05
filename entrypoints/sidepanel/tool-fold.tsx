import { Braces, Brain, ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { formatCount, type Messages } from "../../src/shared/i18n";
import { isToolPartType, type ChatPart } from "../../src/shared/types";
import {
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  IconTooltip,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import { UI_STATE } from "../../src/ui/ui-state";
import {
  ToolDetailContent,
  ToolJson,
  ToolTitle,
  toolPartIcon,
  type ToolPartActions,
} from "./tool-detail";
import { toolRunSummary } from "./tool-step-summary";
import { toolView, type ToolView } from "./tool-view";
import { foldStateKey, useFoldState } from "./use-fold-state";

type ToolItem = { type: "tool"; part: ChatPart; view: ToolView };
type FoldItem = ToolItem | { type: "reasoning"; part: ChatPart };

export function ToolFoldCard({
  part,
  runEnded,
  foldKey,
  ...actions
}: { part: ChatPart; runEnded: boolean; foldKey: string } & ToolPartActions) {
  const t = useMessages();
  const item = toolItem(part, t, runEnded);
  return (
    <div className="tool-card tool-fold" data-state={item.view.status}>
      <FoldRow item={item} foldKey={foldKey} {...actions} />
    </div>
  );
}

export function ToolRun({
  parts,
  runEnded,
  messageId,
  ...actions
}: {
  parts: ChatPart[];
  runEnded: boolean;
  messageId: string;
} & ToolPartActions) {
  const t = useMessages();
  const items: FoldItem[] = parts.map((part) =>
    isToolPartType(part.type)
      ? toolItem(part, t, runEnded)
      : { type: "reasoning", part },
  );
  const calls = items.filter((item): item is ToolItem => item.type === "tool");
  const [open, setOpen] = useFoldState(
    foldStateKey(messageId, "run", calls[0].part.id),
    foldStateKey(messageId, calls[0].part.id),
  );
  const live = runEnded ? [] : calls.filter((item) => item.view.loading);
  const folded = items.filter(
    (item) => item.type !== "tool" || !live.includes(item),
  );
  const settledCalls = calls.filter((item) => !live.includes(item));
  const summarized = settledCalls.length ? settledCalls : calls;
  const failed = calls.filter((item) => item.view.failed).length;
  const summary = toolRunSummary(
    summarized.map(({ view, part }) => ({ name: view.name, part })),
    t,
  );
  const frequency = new Map<string, ToolItem[]>();
  for (const item of summarized)
    frequency.set(item.view.name, [
      ...(frequency.get(item.view.name) || []),
      item,
    ]);
  const [[lead]] = [...frequency.values()].sort((a, b) => b.length - a.length);
  const row = (item: FoldItem) => (
    <FoldRow
      key={item.part.id}
      item={item}
      foldKey={foldStateKey(messageId, item.part.id)}
      {...actions}
    />
  );
  return (
    <div
      className="tool-card tool-run"
      data-state={live.length ? UI_STATE.loading : UI_STATE.done}
    >
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="tool-fold-trigger">
            <span className="tool-icon">
              {toolPartIcon(lead.view, lead.part)}
            </span>
            <span className="tool-run-summary">
              <span className="tool-run-steps">
                {formatCount(t.display.toolSteps.runSteps, calls.length)}
              </span>
              {!!failed && (
                <span className="tool-run-failed">
                  {formatCount(t.display.toolSteps.runFailed, failed)}
                </span>
              )}
              {!!summary && <span className="tool-run-phrases">{summary}</span>}
            </span>
            <ChevronDown size={14} className="ui-accordion-chevron" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="tool-run-list">{folded.map(row)}</div>
        </CollapsibleContent>
      </Collapsible>
      {!!live.length && (
        <div className="tool-run-list tool-run-live">{live.map(row)}</div>
      )}
    </div>
  );
}

function FoldRow({
  item,
  foldKey,
  ...actions
}: { item: FoldItem; foldKey: string } & ToolPartActions) {
  const t = useMessages();
  const [open, setOpen] = useFoldState(foldKey);
  const tool = item.type === "tool" ? item.view : undefined;
  const text = item.part.text?.trim() || "";
  return (
    <div className="tool-fold-row" data-state={tool?.status ?? UI_STATE.done}>
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="tool-fold-trigger">
            <span className="tool-icon">
              {tool ? toolPartIcon(tool, item.part) : <Brain />}
            </span>
            <span className="tool-fold-text">
              <strong className="tool-fold-title">
                {tool ? (
                  <ToolTitle view={tool} />
                ) : (
                  t.sidepanel.runInfo.reasoning
                )}
              </strong>
              <span className="tool-fold-description">
                {tool ? tool.description : text}
              </span>
            </span>
            <ChevronDown size={14} className="ui-accordion-chevron" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          {tool ? (
            <FoldDetail json={<ToolJson view={tool} part={item.part} />}>
              <ToolDetailContent part={item.part} view={tool} {...actions} />
            </FoldDetail>
          ) : (
            <FoldDetail>
              <div className="tool-fold-reasoning ui-selectable">{text}</div>
            </FoldDetail>
          )}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

function FoldDetail({
  json,
  children,
}: {
  json?: ReactNode;
  children: ReactNode;
}) {
  const t = useMessages();
  return (
    <div className="tool-detail tool-fold-detail">
      {children}
      {json && (
        <Popover>
          <IconTooltip label={t.sidepanel.toolRawData}>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="tool-fold-json"
                aria-label={t.sidepanel.toolRawData}
              >
                <Braces />
              </Button>
            </PopoverTrigger>
          </IconTooltip>
          <PopoverContent className="tool-json-popover" align="end">
            {json}
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

function toolItem(part: ChatPart, t: Messages, runEnded: boolean): ToolItem {
  return { type: "tool", part, view: toolView(part, t, runEnded) };
}
