import type { ReactNode } from "react";
import { cn } from "../utils";

export const EMPTY_STATE_VARIANT = {
  card: "card",
  plain: "plain",
  hero: "hero",
  inline: "inline",
} as const;

type EmptyStateVariant =
  (typeof EMPTY_STATE_VARIANT)[keyof typeof EMPTY_STATE_VARIANT];

export function EmptyState({
  icon,
  lead,
  title,
  description,
  action,
  variant = EMPTY_STATE_VARIANT.card,
  className,
}: {
  icon?: ReactNode;
  lead?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  variant?: EmptyStateVariant;
  className?: string;
}) {
  const Title = variant === EMPTY_STATE_VARIANT.hero ? "h2" : "p";
  return (
    <div className={cn("ui-empty-state", className)} data-variant={variant}>
      {icon && (
        <span className="ui-empty-state-icon" aria-hidden>
          {icon}
        </span>
      )}
      {lead}
      <Title className="ui-empty-state-title">{title}</Title>
      {description && (
        <p className="ui-empty-state-description">{description}</p>
      )}
      {action}
    </div>
  );
}
