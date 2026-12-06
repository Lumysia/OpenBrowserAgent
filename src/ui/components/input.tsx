import * as React from "react";
import { cn } from "../utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn("ui-input", className)} {...props} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { autoGrow?: boolean }
>(({ className, autoGrow = false, ...props }, ref) => {
  const fieldRef = React.useRef<HTMLTextAreaElement | null>(null);
  React.useImperativeHandle(ref, () => fieldRef.current as HTMLTextAreaElement);
  useAutoGrow(fieldRef, autoGrow, props.value);
  return (
    <textarea
      ref={fieldRef}
      className={cn("ui-textarea", autoGrow && "ui-textarea-auto", className)}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

function useAutoGrow(
  fieldRef: React.RefObject<HTMLTextAreaElement | null>,
  enabled: boolean,
  value: unknown,
) {
  React.useLayoutEffect(() => {
    if (enabled && fieldRef.current) fitHeight(fieldRef.current);
  }, [enabled, fieldRef, value]);
  React.useEffect(() => {
    const field = fieldRef.current;
    if (!enabled || !field) return;
    let width = field.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (field.offsetWidth === width) return;
      width = field.offsetWidth;
      fitHeight(field);
    });
    observer.observe(field);
    return () => observer.disconnect();
  }, [enabled, fieldRef]);
}

function fitHeight(field: HTMLTextAreaElement) {
  const mirror = document.createElement("textarea");
  mirror.className = field.className;
  mirror.value = field.value;
  mirror.tabIndex = -1;
  mirror.setAttribute("aria-hidden", "true");
  Object.assign(mirror.style, {
    position: "absolute",
    visibility: "hidden",
    pointerEvents: "none",
    width: `${field.offsetWidth}px`,
    height: "0",
    minHeight: "0",
    maxHeight: "none",
    transition: "none",
  });
  field.after(mirror);
  const style = getComputedStyle(field);
  const borders =
    parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
  const height = Math.min(
    Math.max(mirror.scrollHeight + borders, parseFloat(style.minHeight) || 0),
    parseFloat(style.maxHeight) || Infinity,
  );
  mirror.remove();
  field.style.height = `${height}px`;
}

function useCommitDraft(
  value: string,
  onCommit: (value: string) => void,
  commitOnEnter: boolean,
) {
  const [draft, setDraft] = React.useState(value);
  React.useEffect(() => setDraft(value), [value]);
  const commit = () => {
    if (draft !== value) onCommit(draft);
  };
  return {
    value: draft,
    onChange: (event: { target: { value: string } }) =>
      setDraft(event.target.value),
    onBlur: commit,
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key === "Enter" && commitOnEnter) commit();
      if (event.key === "Escape") setDraft(value);
    },
  };
}

type CommitProps<T> = Omit<T, "value" | "defaultValue" | "onChange"> & {
  value: string;
  onCommit: (value: string) => void;
};

export const CommitInput = React.forwardRef<
  HTMLInputElement,
  CommitProps<React.InputHTMLAttributes<HTMLInputElement>>
>(({ value, onCommit, onBlur, onKeyDown, ...props }, ref) => {
  const draft = useCommitDraft(value, onCommit, true);
  return (
    <Input
      ref={ref}
      {...props}
      {...draft}
      onBlur={(event) => {
        draft.onBlur();
        onBlur?.(event);
      }}
      onKeyDown={(event) => {
        draft.onKeyDown(event);
        onKeyDown?.(event);
      }}
    />
  );
});
CommitInput.displayName = "CommitInput";

export const CommitTextarea = React.forwardRef<
  HTMLTextAreaElement,
  CommitProps<React.TextareaHTMLAttributes<HTMLTextAreaElement>>
>(({ value, onCommit, onBlur, onKeyDown, ...props }, ref) => {
  const draft = useCommitDraft(value, onCommit, false);
  return (
    <Textarea
      ref={ref}
      {...props}
      {...draft}
      onBlur={(event) => {
        draft.onBlur();
        onBlur?.(event);
      }}
      onKeyDown={(event) => {
        draft.onKeyDown(event);
        onKeyDown?.(event);
      }}
    />
  );
});
CommitTextarea.displayName = "CommitTextarea";
