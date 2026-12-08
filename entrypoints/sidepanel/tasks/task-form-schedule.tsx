import { Plus, X } from "lucide-react";
import {
  INTERVAL_UNITS,
  LAST_DAY_OF_MONTH,
  TASK_LIMITS,
} from "../../../src/shared/tasks/types";
import {
  Button,
  IconTooltip,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  ToggleGroup,
  ToggleGroupItem,
} from "../../../src/ui/components";
import { useLocale, useMessages } from "../../../src/ui/messages";
import { WEEK_ORDER, weekdayName } from "./task-display";
import {
  SCHEDULE_ENDS,
  isScheduleKind,
  type ScheduleEnd,
  type TaskForm,
} from "./task-form-state";

const MONTH_DAYS = Array.from({ length: 31 }, (_, index) => index + 1);
const NEXT_TIME = "18:00";

type FieldsProps = {
  form: TaskForm;
  set: (patch: Partial<TaskForm>) => void;
};

function TimesField({ form, set }: FieldsProps) {
  const f = useMessages().tasks.form;
  const replace = (index: number, time: string) =>
    set({ times: form.times.map((item, at) => (at === index ? time : item)) });
  return (
    <div className="stack">
      <span className="settings-field-heading">{f.times}</span>
      <div className="task-form-row">
        {form.times.map((time, index) => (
          <div key={index} className="task-form-time">
            <Input
              name="time"
              type="time"
              aria-label={f.time}
              value={time}
              onChange={(event) => replace(index, event.target.value)}
            />
            {form.times.length > 1 && (
              <IconTooltip label={f.removeTime}>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={f.removeTime}
                  onClick={() =>
                    set({ times: form.times.filter((_, at) => at !== index) })
                  }
                >
                  <X size={14} />
                </Button>
              </IconTooltip>
            )}
          </div>
        ))}
      </div>
      {form.times.length < TASK_LIMITS.maxTimesPerDay && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="task-form-add"
          onClick={() =>
            set({
              times: [
                ...form.times,
                form.times.includes(NEXT_TIME) ? "" : NEXT_TIME,
              ],
            })
          }
        >
          <Plus size={14} /> {f.addTime}
        </Button>
      )}
    </div>
  );
}

function WeekdaysField({ form, set }: FieldsProps) {
  const f = useMessages().tasks.form;
  const locale = useLocale();
  return (
    <div className="stack">
      <span className="settings-field-heading">{f.days}</span>
      <ToggleGroup
        type="multiple"
        size="sm"
        aria-label={f.days}
        value={form.days}
        onValueChange={(days) => days.length && set({ days })}
      >
        {WEEK_ORDER.map((day) => (
          <ToggleGroupItem key={day} value={String(day)}>
            {weekdayName(locale, day)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

function MonthDaysField({ form, set }: FieldsProps) {
  const f = useMessages().tasks.form;
  return (
    <div className="stack">
      <span className="settings-field-heading">{f.monthDays}</span>
      <ToggleGroup
        type="multiple"
        size="sm"
        layout="grid"
        aria-label={f.monthDays}
        value={form.monthDays}
        onValueChange={(monthDays) => monthDays.length && set({ monthDays })}
      >
        {MONTH_DAYS.map((day) => (
          <ToggleGroupItem key={day} value={String(day)}>
            {day}
          </ToggleGroupItem>
        ))}
        <ToggleGroupItem wide value={String(LAST_DAY_OF_MONTH)}>
          {f.lastDay}
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}

function EndsField({ form, set }: FieldsProps) {
  const f = useMessages().tasks.form;
  const endNames: Record<ScheduleEnd, string> = {
    never: f.endsNever,
    until: f.endsOn,
    count: f.endsAfter,
  };
  return (
    <div className="task-form-row">
      <Label>
        {f.ends}
        <Select
          value={form.ends}
          onValueChange={(ends) =>
            set({ ends: ends as ScheduleEnd, endsModeEdited: true })
          }
        >
          <SelectTrigger aria-label={f.ends}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SCHEDULE_ENDS.map((end) => (
              <SelectItem key={end} value={end}>
                {endNames[end]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Label>
      {form.ends === "until" && (
        <Label>
          {f.until}
          <Input
            name="until"
            type="date"
            value={form.until}
            onChange={(event) =>
              set({ until: event.target.value, untilEdited: true })
            }
          />
        </Label>
      )}
      {form.ends === "count" && (
        <Label>
          {f.count}
          <Input
            name="count"
            type="number"
            min={1}
            max={TASK_LIMITS.maxRepeatCount}
            value={form.count}
            onChange={(event) =>
              set({ count: event.target.value, countEdited: true })
            }
          />
        </Label>
      )}
    </div>
  );
}

function IntervalField({ form, set }: FieldsProps) {
  const t = useMessages();
  const f = t.tasks.form;
  return (
    <div className="task-form-row">
      <Label>
        {f.every}
        <Input
          name="every"
          type="number"
          min={1}
          max={TASK_LIMITS.maxIntervalCount}
          value={form.every}
          onChange={(event) => set({ every: event.target.value })}
        />
      </Label>
      <Label>
        {f.unit}
        <Select
          value={form.unit}
          onValueChange={(unit) => set({ unit: unit as TaskForm["unit"] })}
        >
          <SelectTrigger aria-label={f.unit}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {INTERVAL_UNITS.map((unit) => (
              <SelectItem key={unit} value={unit}>
                {t.tasks.unitNames[unit]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Label>
    </div>
  );
}

export function ScheduleFields({ form, set: setForm }: FieldsProps) {
  const set = (patch: Partial<TaskForm>) =>
    setForm({ ...patch, scheduleEdited: true });
  const f = useMessages().tasks.form;
  if (!isScheduleKind(form.kind)) return null;
  if (form.kind === "once")
    return (
      <Label>
        {f.at}
        <Input
          name="at"
          type="datetime-local"
          value={form.at}
          onChange={(event) => set({ at: event.target.value })}
        />
      </Label>
    );
  return (
    <>
      {form.kind === "interval" ? (
        <IntervalField form={form} set={set} />
      ) : (
        <TimesField form={form} set={set} />
      )}
      {form.kind === "weekly" && <WeekdaysField form={form} set={set} />}
      {form.kind === "monthly" && <MonthDaysField form={form} set={set} />}
      <EndsField form={form} set={setForm} />
    </>
  );
}
