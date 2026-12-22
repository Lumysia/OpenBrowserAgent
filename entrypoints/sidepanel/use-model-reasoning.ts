import { useEffect, useState } from "react";
import {
  requestModelReasoning,
  type ModelReasoning,
} from "../../src/shared/provider-requests";
import {
  REASONING_DEFAULT,
  type ReasoningEffort,
} from "../../src/shared/reasoning";
import { storage } from "../../src/shared/storage";
import type { ModelConfig } from "../../src/shared/types";
import { useStoredState } from "../../src/ui/useStoredState";

const NONE: ModelReasoning = { levels: [], effort: REASONING_DEFAULT };

export function useModelReasoning(
  stored: ReasoningEffort | undefined,
  modelIds: Array<string | undefined>,
  models: ModelConfig[],
) {
  const [reasoning, setReasoning] = useState<ModelReasoning>();
  const [reports] = useStoredState(storage.reportedLevels);
  const key = modelIds.join("\n");
  useEffect(() => {
    let current = true;
    requestModelReasoning(
      stored,
      ...key.split("\n").map((id) => id || undefined),
    )
      .then((next) => current && setReasoning(next))
      .catch(() => current && setReasoning(NONE));
    return () => {
      current = false;
    };
  }, [stored, key, models, reports]);
  return reasoning;
}
