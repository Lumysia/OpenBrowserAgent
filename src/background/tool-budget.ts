import { toolStepsLeftNote } from "../shared/model-notes";

const LOW_STEPS = 5;
const LOW_SHARE = 0.1;

export function toolBudget(max: number) {
  const low = Math.max(LOW_STEPS, Math.ceil(max * LOW_SHARE));
  let warned = false;
  let ended = false;
  return {
    note(done: number) {
      const left = max - done - 1;
      if (left < 0) return "";
      if (left === 0) {
        if (ended) return "";
        ended = true;
        return toolStepsLeftNote(0);
      }
      if (warned || left > low) return "";
      warned = true;
      return toolStepsLeftNote(left);
    },
  };
}
