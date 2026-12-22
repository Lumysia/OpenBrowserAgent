import { Globe, Highlighter, Keyboard, ListChecks } from "lucide-react";
import {
  normalizeSmartBarSettings,
  SMART_BAR_EDIT_ACTIONS,
  SMART_BAR_PAGE_ACTIONS,
  SMART_BAR_SITE_MODE,
  SMART_BAR_TRIGGER,
  type SmartBarAction,
  type SmartBarBuiltinAction,
  type SmartBarSettings,
  type SmartBarSiteMode,
  type SmartBarTrigger,
} from "../../src/shared/smart-bar";
import { storage } from "../../src/shared/storage";
import {
  effectivePins,
  PIN_SURFACE,
  withPins,
  type PinSurface,
} from "../../src/shared/pinned-skills";
import {
  SettingSwitchCard,
  SettingToggleRow,
  ToggleGroup,
  ToggleGroupItem,
  SettingsPageHeader,
  SettingsSection,
} from "../../src/ui/components";
import { useStoredState } from "../../src/ui/useStoredState";
import { useCommands } from "../../src/ui/use-commands";
import { useSkillCatalog } from "../../src/ui/useSkillCatalog";
import { SMART_BAR_COMMAND } from "../../src/shared/smart-bar-protocol";
import { CommandShortcut } from "./command-shortcut";
import { HostListEditor } from "./host-list-editor";
import { PinnedSkillsEditor } from "./pinned-skills-editor";
import { useMessages } from "../../src/ui/messages";

export function SmartBarPage() {
  const [preferences, setPreferences] = useStoredState(storage.preferences);
  const { entries } = useSkillCatalog();
  const commands = useCommands();
  const t = useMessages();
  const s = t.smartBar;
  if (!preferences || !entries || !commands) return null;
  const settings = normalizeSmartBarSettings(preferences.smartBar);
  const update = (change: Partial<SmartBarSettings>) =>
    setPreferences((previous) => ({
      ...previous,
      smartBar: { ...normalizeSmartBarSettings(previous.smartBar), ...change },
    }));
  const hostLabels = {
    placeholder: s.sitePlaceholder,
    add: s.addSite,
    remove: s.removeSite,
    invalid: s.invalidSite,
    empty: s.noSites,
  };
  const pins = effectivePins(preferences);
  const setPins = (surface: PinSurface, names: string[]) =>
    setPreferences((previous) => withPins(previous, surface, names));
  const actionToggles = (
    actions: readonly SmartBarBuiltinAction[],
    disabled: SmartBarAction[],
    key: "disabledPageActions" | "disabledEditActions",
    surface: PinSurface,
  ) => (
    <div className="stack">
      <div className="settings-toggle-list">
        {actions.map((action) => (
          <SettingToggleRow
            key={action}
            title={s.actions[action]}
            value={!disabled.includes(action)}
            onChange={(on) =>
              update({
                [key]: on
                  ? disabled.filter((item) => item !== action)
                  : [...disabled, action],
              })
            }
          />
        ))}
      </div>
      <PinnedSkillsEditor
        entries={entries}
        names={pins[surface]}
        onChange={(names) => setPins(surface, names)}
      />
      <small className="muted">{s.pinnedDescription}</small>
    </div>
  );

  return (
    <div className="stack">
      <SettingsPageHeader
        icon={<Highlighter />}
        title={s.settingsTitle}
        description={s.settingsDescription}
      />
      <SettingSwitchCard
        icon={<Highlighter size={18} />}
        title={s.enable}
        description={s.enableDescription}
        checked={settings.enabled}
        onChange={(enabled) => update({ enabled })}
      />
      <SettingsSection
        icon={<Keyboard />}
        title={s.trigger}
        description={s.triggerDescription}
        contentClassName="stack"
      >
        <ToggleGroup
          type="single"
          aria-label={s.trigger}
          value={settings.trigger}
          onValueChange={(trigger) =>
            trigger && update({ trigger: trigger as SmartBarTrigger })
          }
        >
          <ToggleGroupItem value={SMART_BAR_TRIGGER.selection}>
            {s.triggerSelection}
          </ToggleGroupItem>
          <ToggleGroupItem value={SMART_BAR_TRIGGER.shortcut}>
            {s.triggerShortcut}
          </ToggleGroupItem>
        </ToggleGroup>
        {settings.trigger === SMART_BAR_TRIGGER.shortcut && (
          <CommandShortcut command={SMART_BAR_COMMAND} commands={commands} />
        )}
      </SettingsSection>
      <SettingsSection
        icon={<ListChecks />}
        title={s.pageActions}
        description={s.pageActionsDescription}
      >
        {actionToggles(
          SMART_BAR_PAGE_ACTIONS,
          settings.disabledPageActions,
          "disabledPageActions",
          PIN_SURFACE.smartBar,
        )}
      </SettingsSection>
      <SettingsSection
        icon={<ListChecks />}
        title={s.editActions}
        description={s.editActionsDescription}
      >
        {actionToggles(
          SMART_BAR_EDIT_ACTIONS,
          settings.disabledEditActions,
          "disabledEditActions",
          PIN_SURFACE.smartBarEdit,
        )}
      </SettingsSection>
      <SettingsSection
        icon={<Globe />}
        title={s.sites}
        description={s.sitesDescription}
        contentClassName="stack"
      >
        <ToggleGroup
          type="single"
          aria-label={s.sites}
          value={settings.siteMode}
          onValueChange={(siteMode) =>
            siteMode && update({ siteMode: siteMode as SmartBarSiteMode })
          }
        >
          <ToggleGroupItem value={SMART_BAR_SITE_MODE.blockList}>
            {s.siteModeBlockList}
          </ToggleGroupItem>
          <ToggleGroupItem value={SMART_BAR_SITE_MODE.allowList}>
            {s.siteModeAllowList}
          </ToggleGroupItem>
        </ToggleGroup>
        {settings.siteMode === SMART_BAR_SITE_MODE.allowList ? (
          <HostListEditor
            label={s.allowedSites}
            hosts={settings.allowedHosts}
            labels={hostLabels}
            onChange={(allowedHosts) => update({ allowedHosts })}
          />
        ) : (
          <HostListEditor
            label={s.blockedSites}
            hosts={settings.blockedHosts}
            labels={hostLabels}
            onChange={(blockedHosts) => update({ blockedHosts })}
          />
        )}
      </SettingsSection>
    </div>
  );
}
