import { useState } from "react";
import { Card, CardContent, Feedback } from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import { SyncUnlockForm } from "../../src/ui/sync-unlock-form";
import { useSetupBusy, type SetupBusyReport } from "./use-setup-busy";

export function SetupPassphraseStep({
  unlocked,
  onBusy,
  onUnlocked,
}: {
  unlocked: boolean;
  onBusy: SetupBusyReport;
  onUnlocked: () => void;
}) {
  const s = useMessages().setup;
  const [checking, setChecking] = useState(false);
  useSetupBusy(onBusy, checking ? s.unlocking : undefined);
  if (unlocked)
    return <Feedback className="setup-feedback">{s.keysUnlocked}</Feedback>;
  return (
    <Card>
      <CardContent>
        <SyncUnlockForm onDone={onUnlocked} onBusyChange={setChecking} />
      </CardContent>
    </Card>
  );
}
