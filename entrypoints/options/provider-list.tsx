import { useState } from "react";
import { Plus } from "lucide-react";
import { Accordion, Button } from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import { ProviderAccordion } from "./provider-accordion";
import type { ProviderChoice } from "./provider-choices";
import { ProviderPicker } from "./provider-picker";
import { useProviders } from "./use-providers";

export function ProviderList() {
  const t = useMessages();
  const { providers, addProvider, updateProvider, deleteProvider, modelAdded } =
    useProviders();
  const [openProviders, setOpenProviders] = useState<string[]>([]);

  if (!providers) return null;

  function add(choice: ProviderChoice) {
    const providerId = addProvider(choice);
    setOpenProviders((items) =>
      items.includes(providerId) ? items : [providerId, ...items],
    );
  }

  return (
    <div className="stack">
      <div className="provider-add-row">
        <ProviderPicker onPick={add}>
          <Button>
            <Plus size={16} /> {t.sidepanel.addProvider}
          </Button>
        </ProviderPicker>
      </div>
      <Accordion
        type="multiple"
        value={openProviders}
        onValueChange={setOpenProviders}
        className="stack"
      >
        {Object.entries(providers).map(([providerId, provider]) => (
          <ProviderAccordion
            key={providerId}
            providerId={providerId}
            value={provider}
            onChange={(next) => updateProvider(providerId, next)}
            onDelete={() => deleteProvider(providerId)}
            onModelAdded={(model) => modelAdded(model)}
          />
        ))}
      </Accordion>
    </div>
  );
}
