import type { Messages } from "../../src/shared/i18n";
import {
  providerDefaultBaseUrl,
  providerUrlOptions,
} from "../../src/shared/provider-traits";
import type { ProviderConfig } from "../../src/shared/types";
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../src/ui/components";

export function ProviderBaseUrl({
  t,
  value,
  onChange,
}: {
  t: Messages;
  value: ProviderConfig;
  onChange: (value: ProviderConfig) => void;
}) {
  const options = providerUrlOptions(value);
  if (options.length) {
    return (
      <Label>
        {t.options.baseUrl}
        <Select
          value={value.baseUrl || options[0]}
          onValueChange={(baseUrl) => onChange({ ...value, baseUrl })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((url) => (
              <SelectItem key={url} value={url}>
                {url}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Label>
    );
  }
  return (
    <Label>
      {t.options.baseUrl}
      <Input
        value={value.baseUrl || ""}
        placeholder={providerDefaultBaseUrl(value)}
        onChange={(event) =>
          onChange({ ...value, baseUrl: event.target.value })
        }
      />
    </Label>
  );
}
