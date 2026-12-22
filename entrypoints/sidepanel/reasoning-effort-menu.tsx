import { Brain, ChevronUp } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import type { ReasoningEffort } from "../../src/shared/reasoning";
import {
  ActionListItem,
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import { reasoningEffortLabel } from "../../src/ui/reasoning-labels";

function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
  if (!step) return;
  const buttons = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
      "button:not(:disabled)",
    ),
  ];
  const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (index < 0) return;
  event.preventDefault();
  buttons[(index + step + buttons.length) % buttons.length]?.focus();
}

export function ReasoningEffortMenu({
  options,
  effort,
  onPick,
}: {
  options: ReasoningEffort[] | undefined;
  effort: ReasoningEffort;
  onPick: (effort: ReasoningEffort) => void;
}) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  if (!options || options.length < 2)
    return (
      <div className="reasoning-effort-menu">
        <div className="reasoning-effort-heading">
          <Brain size={15} aria-hidden />
          <strong>{t.sidepanel.reasoningEffort}</strong>
        </div>
        {options && (
          <small className="reasoning-effort-note">
            {t.sidepanel.reasoningEffortUnknown}
          </small>
        )}
      </div>
    );
  return (
    <div className="reasoning-effort-menu">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" className="reasoning-effort-trigger">
            <Brain size={15} aria-hidden />
            <strong>{t.sidepanel.reasoningEffort}</strong>
            <span className="reasoning-effort-current">
              · {reasoningEffortLabel(t, effort)}
            </span>
            <ChevronUp size={14} className="ui-accordion-chevron" aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="reasoning-effort-popover"
          side="top"
          align="end"
          sideOffset={4}
          aria-label={t.sidepanel.reasoningEffort}
          onKeyDown={moveFocus}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            const levels = event.currentTarget as HTMLElement;
            (
              levels.querySelector<HTMLButtonElement>(
                ".reasoning-effort-item.active",
              ) ?? levels.querySelector<HTMLButtonElement>("button")
            )?.focus();
          }}
        >
          {options.map((option) => (
            <ActionListItem
              key={option}
              className="reasoning-effort-item"
              icon={null}
              title={reasoningEffortLabel(t, option)}
              checked={option === effort}
              onClick={() => {
                setOpen(false);
                onPick(option);
              }}
            />
          ))}
        </PopoverContent>
      </Popover>
    </div>
  );
}
