import { cn } from "../utils";

export function StepDots({
  steps,
  current,
  label,
  stepLabel,
  className,
}: {
  steps: readonly string[];
  current: number;
  label: string;
  stepLabel: (index: number) => string;
  className?: string;
}) {
  return (
    <ol className={cn("ui-step-dots", className)} aria-label={label}>
      {steps.map((step, index) => (
        <li
          key={step}
          className="ui-step-dot"
          data-state={
            index === current
              ? "current"
              : index < current
                ? "complete"
                : "upcoming"
          }
          aria-current={index === current ? "step" : undefined}
        >
          <span className="visually-hidden">{stepLabel(index)}</span>
        </li>
      ))}
    </ol>
  );
}
