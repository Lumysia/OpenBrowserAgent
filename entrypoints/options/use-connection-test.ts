import { useEffect, useState } from "react";
import {
  listProviderModels,
  testProviderModel,
} from "../../src/shared/provider-requests";
import { canonicalJson } from "../../src/shared/sync/codec";
import type { ModelConfig, ProviderConfig } from "../../src/shared/types";
import { errorWithDetail } from "../../src/shared/user-errors";
import { useMessages } from "../../src/ui/messages";

export type ConnectionTestResult =
  | { state: "idle" }
  | { state: "testing" }
  | { state: "ok"; message: string }
  | { state: "noModels"; message: string }
  | { state: "failed"; stage: "list" | "model"; message: string };

export function useConnectionTest(
  providerId: string,
  draft: ProviderConfig,
  chooseModel: (model: ModelConfig) => ModelConfig,
) {
  const t = useMessages();
  const s = t.setup;
  const [result, setResult] = useState<ConnectionTestResult>({
    state: "idle",
  });
  const [listed, setListed] = useState<ModelConfig[]>([]);
  const target = canonicalJson([
    draft.type,
    draft.baseUrl,
    draft.apiKey,
    draft.consent?.host,
  ]);

  useEffect(() => {
    setResult({ state: "idle" });
  }, [target]);

  async function run(typed?: string) {
    setResult({ state: "testing" });
    let model = typed
      ? chooseModel({ id: `${providerId}:${typed}`, name: typed })
      : draft.models?.[0];
    if (!model) {
      let models: ModelConfig[];
      try {
        models = await listProviderModels(providerId, draft);
      } catch (error) {
        setResult({
          state: "failed",
          stage: "list",
          message: errorWithDetail(s.connectionFailed, error, t),
        });
        return;
      }
      setListed(models);
      if (!models.length) {
        setResult({ state: "noModels", message: s.noModelsListed });
        return;
      }
      model = chooseModel(models[0]);
    }
    const name = model.name || model.id;
    try {
      await testProviderModel(providerId, { ...draft, models: [model] }, name);
      setResult({
        state: "ok",
        message: s.connectionOk.replace("{model}", name),
      });
    } catch (error) {
      setResult({
        state: "failed",
        stage: "model",
        message: errorWithDetail(
          s.modelFailed.replace("{model}", name),
          error,
          t,
        ),
      });
    }
  }

  return {
    result,
    listed,
    run: (typed?: string) => void run(typed),
    reset: () => setResult({ state: "idle" }),
  };
}
