import { trimBlankLines } from "../../shared/format";
import { cn } from "../utils";

export function UserText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <span className={cn("ui-user-text ui-selectable", className)}>
      {trimBlankLines(text)}
    </span>
  );
}
