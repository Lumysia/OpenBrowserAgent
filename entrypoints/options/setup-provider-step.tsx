import { useState } from "react";
import {
  catalogModelChoices,
  mergeModelChoices,
} from "../../src/shared/provider-model-choices";
import { providerManualModels } from "../../src/shared/provider-traits";
import { ChevronDown, Loader2, PlugZap } from "lucide-react";
import type { ModelConfig, ProviderConfig } from "../../src/shared/types";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  Feedback,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import {
  modelNameDisplay,
  providerNameDisplay,
  providerTypeLabel,
} from "../../src/ui/provider-display";
import { UI_STATE, stateWhen } from "../../src/ui/ui-state";
import { ProviderConnectionFields } from "./provider-connection-fields";
import { modelWithProviderLabel } from "./provider-drafts";
import type { ProviderChoice } from "./provider-choices";
import { ProviderPicker } from "./provider-picker";
import { useConnectionTest } from "./use-connection-test";
import { useProviderDraft } from "./use-provider-draft";
import { useProviders } from "./use-providers";

export function SetupProviderStep({
  providerId,
  onProviderId,
}: {
  providerId: string | undefined;
  onProviderId: (providerId: string | undefined) => void;
}) {
  const t = useMessages();
  const s = t.setup;
  const { providers, addProvider, updateProvider, deleteProvider, modelAdded } =
    useProviders();
  if (!providers) return null;
  const own = providerId ? providers[providerId] : undefined;
  const ready = Object.values(providers).find(
    (provider) => provider.models?.length,
  );

  function pick(choice: ProviderChoice) {
    if (own && own.type === choice.type && own.catalog === choice.catalog)
      return;
    if (own) deleteProvider(own.id);
    onProviderId(addProvider(choice));
  }

  return (
    <div className="stack">
      {ready && (
        <Feedback className="setup-feedback">
          {s.providerReady.replace(
            "{name}",
            ready.label
              ? providerNameDisplay(ready.label, t)
              : providerTypeLabel(ready.type, t),
          )}
        </Feedback>
      )}
      <Card>
        <CardContent className="stack setup-provider-form">
          <ProviderPicker onPick={pick}>
            <Button
              variant="outline"
              className="ui-combobox-trigger"
              type="button"
              role="combobox"
              aria-label={t.options.providers}
            >
              <span>
                {own?.label
                  ? providerNameDisplay(own.label, t)
                  : own
                    ? providerTypeLabel(own.type, t)
                    : s.providerPlaceholder}
              </span>
              <ChevronDown size={16} />
            </Button>
          </ProviderPicker>
          {own && (
            <SetupProviderForm
              key={own.id}
              providerId={own.id}
              value={own}
              onChange={(next) => updateProvider(own.id, next)}
              onModelAdded={modelAdded}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SetupProviderForm({
  providerId,
  value,
  onChange,
  onModelAdded,
}: {
  providerId: string;
  value: ProviderConfig;
  onChange: (value: ProviderConfig) => void;
  onModelAdded: (model: ModelConfig, replaced: ModelConfig[]) => void;
}) {
  const t = useMessages();
  const s = t.setup;
  const { draft, setDraft } = useProviderDraft(providerId, value, onChange);
  const [typedModel, setTypedModel] = useState("");
  function chooseModel(model: ModelConfig) {
    const added = modelWithProviderLabel(model, draft);
    setDraft((current) => ({ ...current, models: [added] }));
    onModelAdded(added, draft.models ?? []);
    return added;
  }
  const test = useConnectionTest(providerId, draft, chooseModel);
  const { result } = test;
  const testing = result.state === "testing";
  const model = draft.models?.[0];
  const choices = mergeModelChoices(
    catalogModelChoices(providerId, draft),
    test.listed,
  );
  const canType =
    providerManualModels(draft) &&
    (result.state === "noModels" ||
      (result.state === "failed" && result.stage === "list"));

  return (
    <>
      <ProviderConnectionFields
        t={t}
        providerId={providerId}
        draft={draft}
        onDraftChange={setDraft}
      />
      {choices.length > 0 && (
        <Label>
          {s.model}
          <Select
            value={model?.id ?? ""}
            onValueChange={(id) => {
              const picked = choices.find((item) => item.id === id);
              if (!picked) return;
              chooseModel(picked);
              test.reset();
            }}
          >
            <SelectTrigger aria-label={s.model}>
              <SelectValue placeholder={t.options.selectModelToAdd} />
            </SelectTrigger>
            <SelectContent>
              {choices.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {modelNameDisplay(item, t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Label>
      )}
      {canType && (
        <Label>
          {s.modelName}
          <Input
            value={typedModel}
            onChange={(event) => setTypedModel(event.target.value)}
          />
          <CardDescription>{s.modelNameHint}</CardDescription>
        </Label>
      )}
      <div className="row">
        <Button
          variant="secondary"
          className="setup-loading-action"
          data-state={stateWhen(testing, UI_STATE.loading)}
          disabled={testing}
          onClick={() =>
            test.run(canType ? typedModel.trim() || undefined : undefined)
          }
        >
          {testing ? (
            <Loader2 size={16} className="spin" />
          ) : (
            <PlugZap size={16} />
          )}
          {testing ? s.testingConnection : s.testConnection}
        </Button>
      </div>
      {(result.state === "ok" ||
        result.state === "failed" ||
        result.state === "noModels") && (
        <Feedback
          key={result.message}
          error={result.state !== "ok"}
          className="setup-feedback"
          data-state={stateWhen(result.state !== "ok", UI_STATE.error)}
        >
          {result.message}
        </Feedback>
      )}
    </>
  );
}
