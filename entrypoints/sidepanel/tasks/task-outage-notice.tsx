import { CircleAlert } from "lucide-react";
import type { TaskStates } from "../../../src/shared/tasks/types";
import { Feedback } from "../../../src/ui/components";
import { useMessages } from "../../../src/ui/messages";
import { UI_STATE } from "../../../src/ui/ui-state";
import { FailureAction, useFailureText } from "../run-stop-notice";

export function latestOutage(states: TaskStates) {
  return Object.values(states)
    .flatMap((state) => (state.modelOutage ? [state.modelOutage] : []))
    .sort((a, b) => b.at - a.at)[0];
}

export function TaskOutageNotice({ states }: { states: TaskStates }) {
  const t = useMessages();
  const outage = latestOutage(states);
  const reason = useFailureText(outage?.failure);
  if (!outage || reason === null) return null;
  return (
    <div className="run-stop-notice" data-state={UI_STATE.error} role="status">
      <CircleAlert aria-hidden />
      <Feedback error className="run-stop-notice-text">
        {[
          t.tasks.notify.titlePrefix.modelOutage,
          reason ?? t.tasks.notify.modelUnreachable,
          t.tasks.notify.modelOutage,
        ].join("\n")}
      </Feedback>
      <FailureAction failure={outage.failure} />
    </div>
  );
}
