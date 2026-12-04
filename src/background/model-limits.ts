import {
  learnedRefusals,
  withRefusal,
  type ModelRef,
  type ModelRefusal,
} from "../shared/model-limits";
import { storage } from "../shared/storage";

export async function knownRefusals(
  ref: ModelRef | undefined,
): Promise<Set<ModelRefusal>> {
  if (!ref) return new Set();
  try {
    return new Set(
      learnedRefusals(await storage.learnedModelLimits.get(), ref),
    );
  } catch {
    return new Set();
  }
}

export async function rememberRefusal(
  ref: ModelRef | undefined,
  refusal: ModelRefusal,
) {
  if (!ref) return;
  await storage.learnedModelLimits
    .update((learned) => withRefusal(learned, ref, refusal))
    .catch((error) =>
      console.warn("Remembering a model's refusal failed", error),
    );
}
