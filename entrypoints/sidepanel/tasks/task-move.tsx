import { ArrowRightLeft } from "lucide-react";
import { moveTaskHere } from "../../../src/shared/tasks/edit";
import { Button } from "../../../src/ui/components";
import { useMessages } from "../../../src/ui/messages";

export function TaskMoveAction({ taskId }: { taskId: string }) {
  const t = useMessages();
  return (
    <div className="task-row-actions">
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          void moveTaskHere(taskId).catch((error: unknown) =>
            console.warn(error),
          )
        }
      >
        <ArrowRightLeft size={14} />
        {t.tasks.actions.moveHere}
      </Button>
    </div>
  );
}
