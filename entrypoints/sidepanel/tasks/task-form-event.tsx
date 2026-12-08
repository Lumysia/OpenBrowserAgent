import {
  EVENT_LIMITS,
  TASK_EVENTS,
  TASK_EVENT_KINDS,
  URL_FIELD,
  eventAvailable,
  type TaskEventKind,
} from "../../../src/shared/tasks/events";
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../src/ui/components";
import { useMessages } from "../../../src/ui/messages";
import type { TaskForm } from "./task-form-state";

export function EventFields({
  form,
  set,
}: {
  form: TaskForm;
  set: (patch: Partial<TaskForm>) => void;
}) {
  const t = useMessages();
  const f = t.tasks.form;
  if (form.kind !== "event") return null;
  const urlField = TASK_EVENTS[form.event].url;
  return (
    <>
      <Label>
        {f.event}
        <Select
          value={form.event}
          onValueChange={(event) => set({ event: event as TaskEventKind })}
        >
          <SelectTrigger aria-label={f.event}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TASK_EVENT_KINDS.filter(
              (event) => event === form.event || eventAvailable(event),
            ).map((event) => (
              <SelectItem key={event} value={event}>
                {t.tasks.events[event]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Label>
      {urlField !== URL_FIELD.none && (
        <>
          <Label>
            {urlField === URL_FIELD.required ? f.urlPattern : f.downloadPattern}
            <Input
              name="urlPattern"
              value={form.urlPattern}
              maxLength={EVENT_LIMITS.patternChars}
              placeholder="shop.example/products/*"
              onChange={(event) => set({ urlPattern: event.target.value })}
            />
          </Label>
          <small className="muted">{f.patternHint}</small>
          {urlField === URL_FIELD.required && (
            <small className="muted">{f.pageTabHint}</small>
          )}
        </>
      )}
      <div className="task-form-row">
        <Label>
          {f.coalesceSeconds}
          <Input
            name="coalesceSeconds"
            type="number"
            min={0}
            max={EVENT_LIMITS.maxCoalesceSeconds}
            value={form.coalesceSeconds}
            onChange={(event) => set({ coalesceSeconds: event.target.value })}
          />
        </Label>
        <Label>
          {f.maxRunsPerHour}
          <Input
            name="maxRunsPerHour"
            type="number"
            min={0}
            max={EVENT_LIMITS.maxRunsPerHour}
            value={form.maxRunsPerHour}
            onChange={(event) => set({ maxRunsPerHour: event.target.value })}
          />
        </Label>
      </div>
      <small className="muted">{f.eventHint}</small>
    </>
  );
}
