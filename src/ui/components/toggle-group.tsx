import * as React from "react";
import * as ToggleGroupPrimitive from "@radix-ui/react-toggle-group";
import { cn } from "../utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

const ToggleGroup = React.forwardRef<
  React.ElementRef<typeof ToggleGroupPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Root> & {
    size?: "default" | "sm";
    layout?: "row" | "grid" | "wrap";
  }
>(({ className, size = "default", layout = "row", ...props }, ref) => (
  <ToggleGroupPrimitive.Root
    ref={ref}
    className={cn(
      "ui-toggle-group",
      size === "sm" && "ui-toggle-group-sm",
      layout === "grid" && "ui-toggle-group-grid",
      layout === "wrap" && "ui-toggle-group-wrap",
      className,
    )}
    {...props}
  />
));
ToggleGroup.displayName = ToggleGroupPrimitive.Root.displayName;

const ToggleGroupItem = React.forwardRef<
  React.ElementRef<typeof ToggleGroupPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Item> & {
    tooltip?: string;
    wide?: boolean;
  }
>(({ className, tooltip, wide, children, ...props }, ref) => {
  const item = (
    <ToggleGroupPrimitive.Item
      ref={ref}
      className={cn(
        "ui-toggle-group-item",
        wide && "ui-toggle-group-item-wide",
        className,
      )}
      asChild={!!tooltip}
      {...props}
    >
      {tooltip ? <TooltipTrigger>{children}</TooltipTrigger> : children}
    </ToggleGroupPrimitive.Item>
  );
  if (!tooltip) return item;
  return (
    <Tooltip>
      {item}
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
});
ToggleGroupItem.displayName = ToggleGroupPrimitive.Item.displayName;

export { ToggleGroup, ToggleGroupItem };
