import * as React from "react";
import { cn } from "../utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

export function ContextPill({
  icon,
  imageSrc,
  imageFill = false,
  label,
  tooltip,
  unavailable = false,
  onClick,
  className,
  ...props
}: {
  icon?: React.ReactNode;
  imageSrc?: string;
  imageFill?: boolean;
  label: React.ReactNode;
  tooltip: React.ReactNode;
  unavailable?: boolean;
  onClick?: () => void;
  className?: string;
} & Pick<React.AriaAttributes, "aria-label">) {
  const [imageFailed, setImageFailed] = React.useState(false);
  React.useEffect(() => setImageFailed(false), [imageSrc]);
  const media =
    imageSrc && !imageFailed ? (
      <img
        src={imageSrc}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setImageFailed(true)}
      />
    ) : (
      icon
    );
  const content = (
    <>
      {media && (
        <span
          className="ui-context-pill-icon"
          data-fill={imageFill && imageSrc && !imageFailed ? "" : undefined}
          aria-hidden
        >
          {media}
        </span>
      )}
      <span className="ui-context-pill-label">{label}</span>
    </>
  );
  const shared = {
    className: cn("ui-context-pill", className),
    "data-unavailable": unavailable ? "" : undefined,
    ...props,
  };
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {onClick ? (
          <button type="button" onClick={onClick} {...shared}>
            {content}
          </button>
        ) : (
          <span {...shared}>{content}</span>
        )}
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}

export function ContextPillList({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("ui-context-pill-list", className)} {...props} />;
}
