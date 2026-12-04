import type { HTMLAttributes } from "react";
import { cn } from "../utils";

export function Skeleton({
  loading = true,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { loading?: boolean }) {
  return (
    <div
      aria-hidden="true"
      {...props}
      data-loading={loading}
      className={cn("ui-skeleton", className)}
    />
  );
}
