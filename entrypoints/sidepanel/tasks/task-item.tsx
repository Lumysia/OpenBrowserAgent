import { Pause, Pencil, Play, Trash2, Zap } from "lucide-react";
import {
  idleReason,
  type RunContext,
} from "../../../src/shared/tasks/lifecycle";
import {
  TASK_RESULT,
  isKnownTrigger,
  type ScheduledTask,
  type TaskDevice,
  type TaskState,
} from "../../../src/shared/tasks/types";
import { formatDateTime } from "../../../src/shared/format";
import { devicePlace } from "../../../src/shared/tasks/devices";
import {
  Badge,
  Button,
  ConfirmIconButton,
  IconTooltip,
} from "../../../src/ui/components";
import { useLocale, useMessages } from "../../../src/ui/messages";
import { cn } from "../../../src/ui/utils";
import { formatRelativeTime } from "../format";
import { placeStatus, scheduleText, taskStatus } from "./task-display";
import { TaskApprovalActions } from "./task-approval";
import { TaskMoveAction } from "./task-move";

export function TaskItem({
  task,
  state,
  context,
  devices,
  onOpenChat,
  onEdit,
  onRunNow,
  onSetPaused,
  onDelete,
}: {
  task: ScheduledTask;
  state: TaskState;
  context: RunContext;
  devices: TaskDevice[];
  onOpenChat: (chatId: string) => void;
  onEdit: () => void;
  onRunNow: () => void;
  onSetPaused: (paused: boolean) => void;
  onDelete: () => void;
}) {
  const t = useMessages();
  const locale = useLocale();
  const now = Date.now();
  const status = taskStatus(t, task, state, context, devices, now);
  const place = devicePlace(task.deviceId, devices, context.deviceId, now);
  const tag =
    status ??
    (devices.length > 1 && place.kind === "here"
      ? placeStatus(t, place)
      : undefined);
  const result = state.lastResult;
  const paused = !task.enabled || !!state.pausedBy;
  const mine = task.deviceId === context.deviceId;
  const known = isKnownTrigger(task.trigger);
  const reason = idleReason(task, state, context);
  const waiting = reason === "needsOk";
  const chatId =
    state.running?.chatId || state.modelOutage?.chatId || result?.chatId;
  const resultLine = result
    ? `${t.tasks.results[result.status]} · ${formatRelativeTime(t, result.at)}${
        result.summary && result.status !== TASK_RESULT.unchanged
          ? ` — ${result.summary}`
          : ""
      }`
    : "";
  const nextLine =
    !reason && !state.running && state.nextRunAt !== undefined
      ? t.tasks.nextRun.replace(
          "{time}",
          formatDateTime(locale, Math.max(state.nextRunAt, Date.now())),
        )
      : "";
  return (
    <div
      className={cn(
        "history-item",
        "multiline",
        "task-item",
        state.unseen && "unread-complete",
      )}
      data-task-id={task.id}
    >
      <Button
        variant="ghost"
        className="history-select"
        disabled={!chatId && !known}
        onClick={() => (chatId ? onOpenChat(chatId) : onEdit())}
      >
        <span className="history-title-row">
          {state.unseen && (
            <span className="history-unread-dot" aria-hidden="true" />
          )}
          {tag && (
            <Badge className="task-status" data-tone={tag.tone}>
              {tag.label}
            </Badge>
          )}
          <strong>{task.title || t.tasks.untitled}</strong>
        </span>
        <small className="history-item-wrap">
          {scheduleText(t, task.trigger)}
        </small>
        {resultLine && <small className="task-result">{resultLine}</small>}
        {nextLine && <small>{nextLine}</small>}
      </Button>
      <div className="history-item-actions">
        <IconTooltip label={t.tasks.actions.runNow}>
          <Button
            variant="ghost"
            size="icon"
            className="history-item-action"
            aria-label={t.tasks.actions.runNow}
            disabled={!mine || !known || waiting || !!state.running}
            onClick={onRunNow}
          >
            <Zap size={13} />
          </Button>
        </IconTooltip>
        <IconTooltip
          label={paused ? t.tasks.actions.resume : t.tasks.actions.pause}
        >
          <Button
            variant="ghost"
            size="icon"
            className="history-item-action"
            aria-label={paused ? t.tasks.actions.resume : t.tasks.actions.pause}
            aria-pressed={paused}
            onClick={() => onSetPaused(!paused)}
          >
            {paused ? <Play size={13} /> : <Pause size={13} />}
          </Button>
        </IconTooltip>
        <IconTooltip label={t.tasks.actions.edit}>
          <Button
            variant="ghost"
            size="icon"
            className="history-item-action"
            aria-label={t.tasks.actions.edit}
            disabled={!known}
            onClick={onEdit}
          >
            <Pencil size={13} />
          </Button>
        </IconTooltip>
        <ConfirmIconButton
          icon={<Trash2 size={13} />}
          label={t.tasks.actions.delete}
          question={t.tasks.actions.deleteConfirm}
          confirmLabel={t.common.delete}
          cancelLabel={t.common.cancel}
          className="history-item-action history-delete-action"
          onConfirm={onDelete}
        />
      </div>
      {waiting && <TaskApprovalActions taskId={task.id} />}
      {place.kind === "offline" && <TaskMoveAction taskId={task.id} />}
    </div>
  );
}
