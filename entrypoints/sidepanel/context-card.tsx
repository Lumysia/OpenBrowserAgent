import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Button, IconTooltip } from "../../src/ui/components";
import { useDeferredRemove } from "./use-deferred-remove";
import { UI_STATE, stateWhen } from "../../src/ui/ui-state";

export function ContextCard({
  icon,
  title,
  fullTitle = title,
  detail,
  removeLabel,
  onRemove,
}: {
  icon: ReactNode;
  title: string;
  fullTitle?: string;
  detail: string;
  removeLabel: string;
  onRemove: () => void;
}) {
  const { removing, remove } = useDeferredRemove(onRemove);
  return (
    <div
      className="context-card"
      data-state={stateWhen(removing, UI_STATE.removing)}
    >
      {icon}
      <span>
        <strong title={fullTitle}>{title}</strong>
        <small title={detail}>{detail}</small>
      </span>
      <IconTooltip label={removeLabel}>
        <Button
          variant="ghost"
          size="icon"
          className="context-close"
          aria-label={removeLabel}
          onClick={remove}
        >
          <X size={14} />
        </Button>
      </IconTooltip>
    </div>
  );
}
