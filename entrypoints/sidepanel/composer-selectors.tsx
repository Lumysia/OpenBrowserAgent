import { Brain } from "lucide-react";
import type { ReactNode } from "react";
import { resolveAgent } from "../../src/shared/agents";
import type { Messages } from "../../src/shared/i18n";
import {
  modelIdParts,
  parseModelDisplayName,
} from "../../src/shared/model-display";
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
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

export function ComposerSelectors() {
  const t = useMessages();
  const { preferences, setPreferences, configuredModels, agents } =
    useComposer();
  const choose = (patch: Partial<Preferences>) =>
    setPreferences((previous) => ({ ...previous, ...patch }));
  const selectedAgent = resolveAgent(agents, preferences?.selectedAgentId);
  const listedAgents = agents.some((agent) => agent.id === selectedAgent.id)
    ? agents
    : [...agents, selectedAgent];
  const { levels, effort } = useModelReasoning(
    preferences?.reasoningEffort,
    [selectedAgent?.modelId, preferences?.selectedModelId],
    configuredModels,
  );
  const options: ReasoningEffort[] = [REASONING_DEFAULT, ...levels];
  const modelName = selectedModelLabel(
    preferences?.selectedModelId,
    configuredModels,
    t,
  );
  const effortName =
    effort === REASONING_DEFAULT ? undefined : reasoningEffortLabel(t, effort);

  return (
    <div className="composer-selectors">
      <SelectorPopover
        menu={COMPOSER_MENU.model}
        kind="model"
        label={`${t.sidepanel.modelAndEffort}: ${modelName}${effortName ? ` · ${effortName}` : ""}`}
        trigger={
          <>
            <span className="composer-model-name">{modelName}</span>
            {effortName && (
              <span className="composer-effort-name">· {effortName}</span>
            )}
          </>
        }
      >
        {(close) => (
          <>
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
            <div className="reasoning-effort-menu">
              <div className="reasoning-effort-heading">
                <Brain size={15} aria-hidden />
                <strong>{t.sidepanel.reasoningEffort}</strong>
              </div>
              {levels.length ? (
                options.map((option) => (
                  <ActionListItem
                    key={option}
                    className="reasoning-effort-item"
                    icon={null}
                    title={reasoningEffortLabel(t, option)}
                    checked={option === effort}
                    onClick={() => {
                      choose({ reasoningEffort: option });
                      close();
                    }}
                  />
                ))
              ) : (
                <small className="reasoning-effort-note">
                  {t.sidepanel.reasoningEffortUnknown}
                </small>
              )}
            </div>
          </>
        )}
      </SelectorPopover>
      {listedAgents.length > 1 && (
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
              {listedAgents.map((agent) => (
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
      )}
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
  kind: "model" | "agent";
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
        <Tooltip>
          <TooltipTrigger asChild>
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
          </TooltipTrigger>
          <TooltipContent>{label}</TooltipContent>
        </Tooltip>
        <PopoverContent className={`${kind}-popover-content`} align="end">
          {children(() => setOpenMenu(null))}
        </PopoverContent>
      </Popover>
    </div>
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
