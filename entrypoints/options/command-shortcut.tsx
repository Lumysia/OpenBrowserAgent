import { ExternalLink } from "lucide-react";
import { getBrowserApi } from "../../src/shared/browser-api";
import { BROWSER_SHORTCUTS_URL } from "../../src/shared/config";
import { openOrFocusUrl } from "../../src/shared/tab-navigation";
import { Button, CardDescription } from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import type { BrowserCommand } from "../../src/ui/use-commands";

const SHORTCUTS_PAGE = getBrowserApi()
  .runtime.getURL("")
  .startsWith("moz-extension:")
  ? undefined
  : BROWSER_SHORTCUTS_URL;

export function CommandShortcut({
  command,
  commands,
}: {
  command: string;
  commands: BrowserCommand[];
}) {
  const t = useMessages();
  const s = t.settings;
  const shortcut = commands.find((item) => item.name === command)?.shortcut;
  if (shortcut === undefined) return null;
  return (
    <>
      <div className="split">
        <CardDescription>
          {shortcut
            ? s.commandShortcut.current.replace("{shortcut}", shortcut)
            : s.commandShortcut.none}
        </CardDescription>
        {SHORTCUTS_PAGE && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void openOrFocusUrl(SHORTCUTS_PAGE)}
          >
            <ExternalLink size={14} />
            {s.commandShortcut.change}
          </Button>
        )}
      </div>
      {!SHORTCUTS_PAGE && (
        <CardDescription>{s.shortcutsFirefoxHint}</CardDescription>
      )}
    </>
  );
}
