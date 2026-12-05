import { useState } from "react";
import { Plus, Terminal } from "lucide-react";
import {
  parseInstallerOutput,
  type InstallerFields,
} from "../../src/shared/local-execution-bridge-install";
import {
  Button,
  CardDescription,
  Feedback,
  Label,
  SettingsSection,
  Textarea,
} from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import { BridgeInstallCommand } from "./bridge-install-command";

export function LocalExecutionBridgeSetup({
  onAdd,
}: {
  onAdd: (fields: InstallerFields) => Promise<void>;
}) {
  const t = useMessages();
  const o = t.options;
  const [output, setOutput] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [adding, setAdding] = useState(false);

  const add = async () => {
    const fields = parseInstallerOutput(output);
    setInvalid(!fields);
    if (!fields) return;
    setAdding(true);
    try {
      await onAdd(fields);
      setOutput("");
    } finally {
      setAdding(false);
    }
  };

  return (
    <SettingsSection
      icon={<Terminal />}
      title={o.localExecutionBridgeSetup}
      description={o.localExecutionBridgeSetupDescription}
      contentClassName="stack"
    >
      <BridgeInstallCommand />
      <Label>
        {o.localExecutionBridgeInstallerOutput}
        <Textarea
          value={output}
          placeholder={o.localExecutionBridgeInstallerOutputPlaceholder}
          onChange={(event) => {
            setOutput(event.currentTarget.value);
            setInvalid(false);
          }}
        />
      </Label>
      {invalid && (
        <Feedback error>
          {o.localExecutionBridgeInstallerOutputInvalid}
        </Feedback>
      )}
      <CardDescription>{o.localExecutionBridgeInstallerHint}</CardDescription>
      <div className="row">
        <Button disabled={!output.trim() || adding} onClick={() => void add()}>
          <Plus size={15} /> {o.localExecutionBridgeAddFromOutput}
        </Button>
      </div>
    </SettingsSection>
  );
}
