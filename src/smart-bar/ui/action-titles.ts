import {
  smartBarSkillName,
  type SmartBarGenerateAction,
  type SmartBarItem,
} from "../../shared/smart-bar";
import type { SmartBarPageConfig } from "../../shared/smart-bar-protocol";

export function itemTitle(item: SmartBarItem, config: SmartBarPageConfig) {
  return "skill" in item ? item.title : config.messages.actions[item.action];
}

export function generateTitle(
  action: SmartBarGenerateAction,
  config: SmartBarPageConfig,
) {
  const skill = smartBarSkillName(action);
  if (skill === undefined) return config.messages.actions.translate;
  const item = config.items.find(
    (entry) => "skill" in entry && entry.skill === skill,
  );
  return item && "skill" in item ? item.title : skill;
}
