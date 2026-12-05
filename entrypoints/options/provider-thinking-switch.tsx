import type { Messages } from "../../src/shared/i18n";
import {
  hasThinkingSwitch,
  providerThinkingSwitch,
  THINKING_SWITCH_OPTIONS,
  type ThinkingSwitch,
} from "../../src/shared/thinking-switch";
import type { ProviderConfig } from "../../src/shared/types";
import {
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../src/ui/components";

function optionLabel(t: Messages, value: ThinkingSwitch) {
  return {
    auto: t.options.thinkingSwitchAuto,
    chatTemplate: t.options.thinkingSwitchChatTemplate,
    reasoningEffort: t.options.thinkingSwitchReasoningEffort,
    none: t.options.thinkingSwitchNone,
  }[value];
}

export function ProviderThinkingSwitch({
  t,
  value,
  onChange,
}: {
  t: Messages;
  value: ProviderConfig;
  onChange: (value: ProviderConfig) => void;
}) {
  if (!hasThinkingSwitch(value)) return null;
  return (
    <>
      <Label>
        {t.options.thinkingSwitch}
        <Select
          value={providerThinkingSwitch(value)}
          onValueChange={(thinkingSwitch) =>
            onChange({
              ...value,
              thinkingSwitch: thinkingSwitch as ThinkingSwitch,
            })
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {THINKING_SWITCH_OPTIONS.map((option) => (
              <SelectItem key={option} value={option}>
                {optionLabel(t, option)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Label>
      <p className="muted">{t.options.thinkingSwitchHint}</p>
    </>
  );
}
