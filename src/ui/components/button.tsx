import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

const buttonVariants = cva("ui-button", {
  variants: {
    variant: {
      default: "ui-button-default",
      secondary: "ui-button-secondary",
      ghost: "ui-button-ghost",
      destructive: "ui-button-destructive",
      destructiveOutline: "ui-button-destructive-outline",
      outline: "ui-button-outline",
    },
    size: {
      default: "ui-button-md",
      sm: "ui-button-sm",
      icon: "ui-button-icon",
    },
  },
  defaultVariants: {
    variant: "default",
    size: "default",
  },
});

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  unavailableReason?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, unavailableReason, ...props },
    ref,
  ) => {
    const descriptionId = React.useId();
    const Comp = asChild ? Slot : "button";
    const resolvedVariant = size === "icon" && !variant ? "outline" : variant;
    const block = (event: React.SyntheticEvent) => event.preventDefault();
    const button = (
      <Comp
        className={cn(
          buttonVariants({ variant: resolvedVariant, size }),
          className,
        )}
        ref={ref}
        {...props}
        {...(unavailableReason && {
          "aria-disabled": true,
          "aria-describedby": descriptionId,
          onClick: block,
        })}
      />
    );
    if (!unavailableReason) return button;
    return (
      <>
        <Tooltip>
          <TooltipTrigger asChild>{button}</TooltipTrigger>
          <TooltipContent>{unavailableReason}</TooltipContent>
        </Tooltip>
        <span id={descriptionId} className="visually-hidden">
          {unavailableReason}
        </span>
      </>
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
