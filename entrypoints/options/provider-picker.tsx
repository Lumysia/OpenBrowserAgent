import { useMemo, useState, type ReactNode } from "react";
import { LogIn } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import { providerChoiceGroups, type ProviderChoice } from "./provider-choices";

function matchScore(_value: string, search: string, keywords: string[] = []) {
  const query = search.trim().toLowerCase();
  if (!query) return 1;
  const [name = "", ...rest] = keywords.map((keyword) => keyword.toLowerCase());
  if (name.startsWith(query)) return 1;
  return [name, ...rest].some((text) => text.includes(query)) ? 0.5 : 0;
}

export function ProviderPicker({
  children,
  onPick,
}: {
  children: ReactNode;
  onPick: (choice: ProviderChoice) => void;
}) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  const groups = useMemo(() => providerChoiceGroups(t), [t]);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="ui-combobox-popover" align="start">
        <Command filter={matchScore}>
          <CommandInput placeholder={t.providerSignIn.searchProviders} />
          <CommandList>
            <CommandEmpty>{t.providerSignIn.noProviderMatch}</CommandEmpty>
            {groups.map((group) => (
              <CommandGroup key={group.heading} heading={group.heading}>
                {group.choices.map((choice) => (
                  <CommandItem
                    key={choice.key}
                    value={choice.key}
                    keywords={[
                      choice.label,
                      choice.catalog || "",
                      choice.detail || "",
                    ]}
                    onSelect={() => {
                      onPick(choice);
                      setOpen(false);
                    }}
                  >
                    <span>{choice.label}</span>
                    <span className="ui-command-item-detail">
                      {choice.signIn ? (
                        <LogIn size={14} aria-hidden="true" />
                      ) : (
                        choice.detail
                      )}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
