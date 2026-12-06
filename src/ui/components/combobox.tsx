import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../utils";

const ComboboxTrigger = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { "aria-label": string }
>(({ className, children, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    role="combobox"
    className={cn("ui-select-trigger ui-combobox-trigger", className)}
    {...props}
  >
    <span>{children}</span>
    <ChevronDown size={16} aria-hidden />
  </button>
));
ComboboxTrigger.displayName = "ComboboxTrigger";

export { ComboboxTrigger };
