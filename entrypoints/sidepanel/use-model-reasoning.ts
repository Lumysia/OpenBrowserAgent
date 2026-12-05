import { useEffect, useState } from "react";
import {
  requestModelReasoning,
  type ModelReasoning,
} from "../../src/shared/provider-requests";
import {
  REASONING_DEFAULT,
  type ReasoningEffort,
} from "../../src/shared/reasoning";
import type { ModelConfig } from "../../src/shared/types";

const NONE: ModelReasoning = { levels: [], effort: REASONING_DEFAULT };

export function useModelReasoning(
  stored: ReasoningEffort | undefined,
  modelIds: Array<string | undefined>,
  models: ModelConfig[],
) {
  const [reasoning, setReasoning] = useState(NONE);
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
  }, [stored, key, models]);
  return reasoning;
}
