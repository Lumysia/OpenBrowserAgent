import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { getBrowserApi } from "../../src/shared/browser-api";
import {
  LOCAL_EXECUTION_BRIDGE_BROWSERS,
  localExecutionBridgeInstallCommand,
  type LocalExecutionBridgeBrowser,
} from "../../src/shared/local-execution-bridge-install";
import {
  Button,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import { useTransient } from "../../src/ui/use-transient";

function defaultBrowser(): LocalExecutionBridgeBrowser {
  return getBrowserApi().runtime.getURL("").startsWith("moz-extension:")
    ? "firefox"
    : "chrome";
}

export function BridgeInstallCommand() {
  const t = useMessages();
  const o = t.options;
  const [browser, setBrowser] = useState(defaultBrowser);
  const [copied, showCopied] = useTransient<boolean>();
  const command = localExecutionBridgeInstallCommand(
    browser,
    getBrowserApi().runtime.id,
  );
  return (
    <>
      <Label>
        {o.localExecutionBridgeBrowser}
        <Select
          value={browser}
          onValueChange={(value) =>
            setBrowser(value as LocalExecutionBridgeBrowser)
          }
        >
          <SelectTrigger aria-label={o.localExecutionBridgeBrowser}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LOCAL_EXECUTION_BRIDGE_BROWSERS.map((item) => (
              <SelectItem key={item} value={item}>
                {item}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Label>
      <CommandLine command={command}>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            void navigator.clipboard
              .writeText(command)
              .then(() => showCopied(true))
          }
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? t.common.copied : t.common.copy}
        </Button>
      </CommandLine>
    </>
  );
}

export function CommandLine({
  command,
  children,
}: {
  command: string;
  children?: ReactNode;
}) {
  return (
    <div className="bridge-install-command">
      <code>{command}</code>
      {children}
    </div>
  );
}
