import {
  Copy,
  FileText,
  Search,
  Languages,
  Lightbulb,
  MessageCircleQuestionMark,
  Sparkles,
  SpellCheck,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";
import { BUILTIN_SKILL_NAME } from "../../shared/builtin-skill-names";
import { getBrowserApi } from "../../shared/browser-api";
import {
  SMART_BAR_ACTION,
  smartBarSkillName,
  type SmartBarBuiltinAction,
  type SmartBarGenerateAction,
} from "../../shared/smart-bar";
import {
  SMART_BAR_MESSAGE,
  type SmartBarOpenSidePanelRequest,
  type SmartBarSidePanelRequest,
} from "../../shared/smart-bar-protocol";

export const SMART_BAR_ICONS: Record<SmartBarBuiltinAction, LucideIcon> = {
  [SMART_BAR_ACTION.ask]: MessageCircleQuestionMark,
  [SMART_BAR_ACTION.translate]: Languages,
  [SMART_BAR_ACTION.search]: Search,
  [SMART_BAR_ACTION.copy]: Copy,
};

const SKILL_ICONS: Record<string, LucideIcon> = {
  [BUILTIN_SKILL_NAME.explain]: Lightbulb,
  [BUILTIN_SKILL_NAME.improveWriting]: WandSparkles,
  [BUILTIN_SKILL_NAME.fixSpelling]: SpellCheck,
  [BUILTIN_SKILL_NAME.summarize]: FileText,
};

export function skillIcon(name: string) {
  return Object.hasOwn(SKILL_ICONS, name) ? SKILL_ICONS[name] : Sparkles;
}

export function generateIcon(action: SmartBarGenerateAction) {
  const skill = smartBarSkillName(action);
  return skill === undefined ? Languages : skillIcon(skill);
}

export function openInSidePanel(request: SmartBarSidePanelRequest) {
  const message: SmartBarOpenSidePanelRequest = {
    type: SMART_BAR_MESSAGE.openSidePanel,
    request,
  };
  return send(message);
}

export function hideOnThisSite() {
  return send({ type: SMART_BAR_MESSAGE.hideOnSite });
}

export function turnOffSmartBar() {
  return send({ type: SMART_BAR_MESSAGE.turnOff });
}

function send(message: { type: string }) {
  return getBrowserApi()
    .runtime.sendMessage(message)
    .catch(() => undefined);
}
