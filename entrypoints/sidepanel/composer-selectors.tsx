import { Brain } from "lucide-react";
import type { ReactNode } from "react";
import { DEFAULT_AGENT_ID } from "../../src/shared/agents";
import type { Messages } from "../../src/shared/i18n";
import {
  modelIdParts,
  parseModelDisplayName,
} from "../../src/shared/model-display";
import type { ThinkingLevel } from "@earendil-works/pi-ai";
import {
  REASONING_DEFAULT,
  type ReasoningEffort,
} from "../../src/shared/reasoning";
import { isProviderId } from "../../src/shared/providers";
import type { ModelConfig, Preferences } from "../../src/shared/types";
import {
  ActionListItem,
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../src/ui/components";
import { AgentIcon } from "../../src/ui/agent-icons";
import {
  agentDisplayDescription,
  agentDisplayName,
} from "../../src/ui/agent-display";
import { useMessages } from "../../src/ui/messages";
import { reasoningEffortLabel } from "../../src/ui/reasoning-labels";
import {
  providerNameDisplay,
  providerTypeLabel,
} from "../../src/ui/provider-display";
import { cn } from "../../src/ui/utils";
import { COMPOSER_MENU, type ComposerMenu } from "./sidepanel-menu-state";
import { useChat, useComposer } from "./sidepanel-providers";
import { useModelReasoning } from "./use-model-reasoning";

const MAX_FILLED_BARS = 3;

export function ComposerSelectors() {
  const t = useMessages();
  const { preferences, setPreferences, configuredModels, agents } =
    useComposer();
  const choose = (patch: Partial<Preferences>) =>
    setPreferences((previous) => ({ ...previous, ...patch }));
  const selectedAgent =
    agents.find((agent) => agent.id === preferences?.selectedAgentId) ||
    agents.find((agent) => agent.id === DEFAULT_AGENT_ID) ||
    agents[0];
  const { levels, effort } = useModelReasoning(
    preferences?.reasoningEffort,
    [selectedAgent?.modelId, preferences?.selectedModelId],
    configuredModels,
  );
  const options: ReasoningEffort[] = [REASONING_DEFAULT, ...levels];

  return (
    <div className="composer-selectors">
      <SelectorPopover
        menu={COMPOSER_MENU.model}
        kind="model"
        trigger={selectedModelLabel(
          preferences?.selectedModelId,
          configuredModels,
          t,
        )}
      >
        {(close) => (
          <div className="model-menu">
            {!configuredModels.length && (
              <div className="composer-menu-empty">
                {t.sidepanel.noModelsConfigured}
              </div>
            )}
            {configuredModels.map((model) => {
              const provider = providerName(model, t);
              return (
                <ActionListItem
                  key={model.id}
                  className="model-menu-item"
                  icon={
                    <span className="model-provider-mark">
                      {provider.slice(0, 1).toUpperCase()}
                    </span>
                  }
                  title={modelLabel(model)}
                  hint={provider}
                  checked={preferences?.selectedModelId === model.id}
                  onClick={() => {
                    if (preferences) choose({ selectedModelId: model.id });
                    close();
                  }}
                />
              );
            })}
          </div>
        )}
      </SelectorPopover>
      <SelectorPopover
        menu={COMPOSER_MENU.reasoning}
        kind="reasoning"
        label={t.sidepanel.reasoningEffort}
        trigger={<ReasoningEffortIcon effort={effort} levels={levels} />}
      >
        {(close) => (
          <div className="add-context-menu reasoning-effort-menu">
            <div className="action-list-item muted">
              <Brain size={17} />
              <span>
                <strong>{t.sidepanel.reasoningEffort}</strong>
                <small>
                  {levels.length
                    ? t.sidepanel.reasoningEffortDescription
                    : t.sidepanel.reasoningEffortUnknown}
                </small>
              </span>
            </div>
            {options.map((option) => (
              <ActionListItem
                key={option}
                icon={<ReasoningEffortIcon effort={option} levels={levels} />}
                title={reasoningEffortLabel(t, option)}
                checked={option === effort}
                onClick={() => {
                  choose({ reasoningEffort: option });
                  close();
                }}
              />
            ))}
          </div>
        )}
      </SelectorPopover>
      <SelectorPopover
        menu={COMPOSER_MENU.agent}
        kind="agent"
        label={
          selectedAgent ? agentDisplayName(selectedAgent, t) : t.words.agent
        }
        trigger={<AgentIcon agent={selectedAgent} size={15} />}
      >
        {(close) => (
          <div className="agent-menu">
            {agents.map((agent) => (
              <ActionListItem
                key={agent.id}
                className="agent-menu-item"
                icon={<AgentIcon agent={agent} />}
                title={agentDisplayName(agent, t)}
                hint={agentDisplayDescription(agent, t)}
                checked={selectedAgent?.id === agent.id}
                onClick={() => {
                  choose({ selectedAgentId: agent.id });
                  close();
                }}
              />
            ))}
          </div>
        )}
      </SelectorPopover>
    </div>
  );
}

function SelectorPopover({
  menu,
  kind,
  label,
  trigger,
  children,
}: {
  menu: ComposerMenu;
  kind: "model" | "reasoning" | "agent";
  label?: string;
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const { streaming } = useChat();
  const { openMenu, setOpenMenu } = useComposer();
  return (
    <div className={`selector-anchor ${kind}-anchor`}>
      <Popover
        open={openMenu === menu}
        onOpenChange={(open) => setOpenMenu(open ? menu : null)}
      >
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className={cn("composer-trigger", `composer-${kind}-trigger`)}
            disabled={streaming}
            aria-label={label}
          >
            {trigger}
          </Button>
        </PopoverTrigger>
        <PopoverContent className={`${kind}-popover-content`} align="end">
          {children(() => setOpenMenu(null))}
        </PopoverContent>
      </Popover>
    </div>
  );
}

function filledBars(effort: ReasoningEffort, levels: ThinkingLevel[]) {
  const rank = levels.findIndex((level) => level === effort);
  return rank < 0
    ? 0
    : Math.ceil(((rank + 1) * MAX_FILLED_BARS) / levels.length);
}

function ReasoningEffortIcon({
  effort,
  levels,
}: {
  effort: ReasoningEffort;
  levels: ThinkingLevel[];
}) {
  return (
    <span
      className="reasoning-effort-icon"
      data-filled={filledBars(effort, levels)}
    >
      <Brain size={15} />
      <span className="reasoning-effort-bars" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
    </span>
  );
}

function selectedModelLabel(
  modelId: string | undefined,
  models: ModelConfig[],
  t: Messages,
) {
  const model = models.find((candidate) => candidate.id === modelId);
  if (model) return modelLabel(model);
  return modelId ? modelIdParts(modelId).name : t.sidepanel.selectModel;
}

function providerName(model: ModelConfig, t: Messages) {
  const { provider } = parseModelDisplayName(model);
  if (provider) return providerNameDisplay(provider, t);
  const { providerKey } = modelIdParts(model.id);
  return isProviderId(providerKey)
    ? providerTypeLabel(providerKey, t)
    : providerKey;
}

function modelLabel(model: ModelConfig) {
  return parseModelDisplayName(model).label;
}
