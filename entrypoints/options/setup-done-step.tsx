import { Server } from "lucide-react";
import { setupNeedsProviderNote } from "../../src/shared/setup-steps";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  Feedback,
} from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import type { BrowserCommand } from "../../src/ui/use-commands";
import { ShortcutsSection } from "./shortcuts-section";

export function SetupDoneStep({
  hasChatModel,
  canOpenPanel,
  commands,
  onAddProvider,
}: {
  hasChatModel: boolean;
  canOpenPanel: boolean;
  commands: BrowserCommand[] | undefined;
  onAddProvider: () => void;
}) {
  const t = useMessages();
  const s = t.setup;
  return (
    <div className="stack">
      {setupNeedsProviderNote("done", hasChatModel) && (
        <Card className="setup-note">
          <CardContent className="split">
            <Feedback>{s.noProviderNote}</Feedback>
            <Button variant="outline" size="sm" onClick={onAddProvider}>
              <Server size={14} /> {t.sidepanel.addProvider}
            </Button>
          </CardContent>
        </Card>
      )}
      {!canOpenPanel && (
        <Card>
          <CardContent>
            <CardDescription>{s.openPanelDescription}</CardDescription>
          </CardContent>
        </Card>
      )}
      <ShortcutsSection commands={commands} />
    </div>
  );
}
