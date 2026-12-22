import { ListChecks, MousePointerClick, Pin } from "lucide-react";
import {
  CONTEXT_MENU_ITEM,
  CONTEXT_MENU_TOGGLE_ITEMS,
  normalizeContextMenuSettings,
  type ContextMenuToggleItem,
  type ContextMenuSettings,
} from "../../src/shared/context-menu";
import {
  effectivePins,
  PIN_SURFACE,
  withPins,
} from "../../src/shared/pinned-skills";
import { storage } from "../../src/shared/storage";
import {
  SettingSwitchCard,
  SettingToggleRow,
  SettingsPageHeader,
  SettingsSection,
} from "../../src/ui/components";
import { useStoredState } from "../../src/ui/useStoredState";
import { useSkillCatalog } from "../../src/ui/useSkillCatalog";
import type { SkillEntry } from "../../src/shared/skill-catalog";
import type { Preferences } from "../../src/shared/types";
import { useMessages } from "../../src/ui/messages";
import { PinnedSkillsEditor } from "./pinned-skills-editor";

export const TRANSLATE_MENU_ITEMS: ContextMenuToggleItem[] = [
  CONTEXT_MENU_ITEM.translatePage,
  CONTEXT_MENU_ITEM.translateSubtitles,
];
const OTHER_MENU_ITEMS: ContextMenuToggleItem[] = [
  ...CONTEXT_MENU_TOGGLE_ITEMS,
];

type PreferencesState = {
  preferences: Preferences;
  setPreferences: (update: (previous: Preferences) => Preferences) => void;
};

function contextMenuSettings({
  preferences,
  setPreferences,
}: PreferencesState) {
  const settings = normalizeContextMenuSettings(preferences.contextMenu);
  const update = (change: Partial<ContextMenuSettings>) =>
    setPreferences((previous) => ({
      ...previous,
      contextMenu: {
        ...normalizeContextMenuSettings(previous.contextMenu),
        ...change,
      },
    }));
  return { settings, update };
}

export function ContextMenuPage() {
  const t = useMessages();
  const s = t.contextMenu;
  const [preferences, setPreferences] = useStoredState(storage.preferences);
  const { entries } = useSkillCatalog();
  if (!preferences || !entries) return null;
  const state = { preferences, setPreferences };
  const { settings, update } = contextMenuSettings(state);

  return (
    <div className="stack">
      <SettingsPageHeader
        icon={<MousePointerClick />}
        title={t.settings.rightClick}
        description={s.settingsDescription}
      />
      <SettingSwitchCard
        icon={<MousePointerClick size={18} />}
        title={s.enable}
        description={s.enableDescription}
        checked={settings.enabled}
        onChange={(enabled) => update({ enabled })}
      />
      <ContextMenuItemsSection
        items={OTHER_MENU_ITEMS}
        title={s.itemsTitle}
        description={s.itemsDescription}
        {...state}
      />
      <ContextMenuSkillsSection entries={entries} {...state} />
    </div>
  );
}

function ContextMenuSkillsSection({
  entries,
  preferences,
  setPreferences,
}: PreferencesState & { entries: SkillEntry[] }) {
  const t = useMessages();
  return (
    <SettingsSection
      icon={<Pin />}
      title={t.settings.pinned.label}
      description={t.contextMenu.pinnedDescription}
    >
      <PinnedSkillsEditor
        entries={entries}
        hideLabel
        names={effectivePins(preferences)[PIN_SURFACE.contextMenu]}
        onChange={(names) =>
          setPreferences((previous) =>
            withPins(previous, PIN_SURFACE.contextMenu, names),
          )
        }
      />
    </SettingsSection>
  );
}

export function ContextMenuItemsSection({
  items,
  title,
  description,
  ...state
}: PreferencesState & {
  items: ContextMenuToggleItem[];
  title: string;
  description: string;
}) {
  const t = useMessages();
  const { settings, update } = contextMenuSettings(state);
  const itemLabels = {
    ...t.contextMenu.itemLabels,
    translatePage: t.pageTranslate.menuItemLabel,
    translateSubtitles: t.pageTranslate.subtitles.menuItemLabel,
  };
  return (
    <SettingsSection
      icon={<ListChecks />}
      title={title}
      description={description}
    >
      <div className="settings-toggle-list">
        {items.map((item) => (
          <SettingToggleRow
            key={item}
            title={itemLabels[item]}
            value={!settings.disabledItems.includes(item)}
            disabled={!settings.enabled}
            onChange={(on) =>
              update({
                disabledItems: on
                  ? settings.disabledItems.filter((other) => other !== item)
                  : [...settings.disabledItems, item],
              })
            }
          />
        ))}
      </div>
    </SettingsSection>
  );
}
