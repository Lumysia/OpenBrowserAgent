import { SlidersHorizontal } from "lucide-react";
import {
  CAPABILITIES,
  CAPABILITY_STATE,
  capabilityState,
  withCapability,
  type Capability,
} from "../../src/shared/agent-capabilities";
import { mayActUnattended } from "../../src/shared/agents";
import { areCdpAvailable } from "../../src/shared/runtime-capabilities";
import { storage } from "../../src/shared/storage";
import { mayActHere } from "../../src/shared/tasks/approval";
import { allowAgentHere } from "../../src/shared/tasks/edit";
import type { Agent } from "../../src/shared/types";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  Label,
  Switch,
  SettingsSummary,
  ToggleGroup,
  ToggleGroupItem,
} from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import { useStoredState } from "../../src/ui/useStoredState";

export function AgentToolsEditor({
  agent,
  readOnly = false,
  onChange,
}: {
  agent: Agent;
  readOnly?: boolean;
  onChange: (patch: Partial<Agent>) => void;
}) {
  const t = useMessages();
  const [approvals] = useStoredState(storage.agentActApprovals);
  const pendingHere =
    !readOnly &&
    !!approvals &&
    mayActUnattended(agent) &&
    !mayActHere(agent, approvals);
  const rows = [
    {
      id: "workspace-files",
      label: t.options.agentWorkspaceToggle,
      description: t.options.agentWorkspaceToggleDescription,
      checked: agent.workspace,
      onChange: (checked: boolean) => onChange({ workspace: checked }),
    },
    {
      id: "act-unattended",
      label: t.tasks.agentPermission.label,
      description: t.tasks.agentPermission.description,
      checked: mayActUnattended(agent),
      onChange: (checked: boolean) => onChange({ actUnattended: checked }),
    },
  ];
  const capabilities = CAPABILITIES.filter(
    (capability) => areCdpAvailable() || !capability.needsDebugger,
  );
  return (
    <Accordion type="single" collapsible className="agent-tools-accordion">
      <AccordionItem value="tools">
        <AccordionTrigger>
          <SettingsSummary
            icon={<SlidersHorizontal size={15} />}
            title={t.options.agentTools}
            description={
              readOnly
                ? t.options.builtinAgentToolsDescription
                : t.options.agentToolsDescription
            }
          />
        </AccordionTrigger>
        <AccordionContent>
          <div className="agent-tools-grid">
            {capabilities.map((capability) => (
              <CapabilityRow
                key={capability.id}
                agent={agent}
                capability={capability}
                readOnly={readOnly}
                onChange={onChange}
              />
            ))}
            {rows.map((row) => (
              <div className="agent-tool-row" key={row.id}>
                <Label
                  className="agent-tool-label"
                  htmlFor={`agent-tool-${row.id}`}
                >
                  {row.label}
                  <small>{row.description}</small>
                </Label>
                <Switch
                  id={`agent-tool-${row.id}`}
                  checked={row.checked}
                  disabled={readOnly}
                  onCheckedChange={row.onChange}
                />
              </div>
            ))}
          </div>
          {pendingHere && (
            <div className="agent-tool-pending">
              <small>{t.tasks.agentPermission.pendingHere}</small>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void allowAgentHere(agent).catch(console.warn)}
              >
                {t.tasks.agentPermission.allowHere}
              </Button>
            </div>
          )}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function CapabilityRow({
  agent,
  capability,
  readOnly,
  onChange,
}: {
  agent: Agent;
  capability: Capability;
  readOnly: boolean;
  onChange: (patch: Partial<Agent>) => void;
}) {
  const t = useMessages();
  const state = capabilityState(agent, capability);
  const rows = t.options.agentCapabilityRows as Record<
    string,
    { label: string; description: string } | undefined
  >;
  const group = capability.groups[0];
  const text = rows[capability.id] ?? {
    label: t.options.agentToolGroups[group],
    description: t.options.agentToolGroupDescriptions[group],
  };
  const states = t.options.agentCapabilityStates;
  const choices = [
    CAPABILITY_STATE.allow,
    ...(capability.ask ? [CAPABILITY_STATE.ask] : []),
    CAPABILITY_STATE.off,
  ] as const;
  return (
    <div className="agent-tool-row agent-capability-row">
      <Label
        className="agent-tool-label"
        id={`agent-capability-${capability.id}`}
      >
        {text.label}
        <small>
          {text.description}
          {state === CAPABILITY_STATE.mixed && ` ${states.mixed}.`}
        </small>
      </Label>
      <ToggleGroup
        type="single"
        size="sm"
        value={state === CAPABILITY_STATE.mixed ? "" : state}
        disabled={readOnly}
        aria-labelledby={`agent-capability-${capability.id}`}
        onValueChange={(next) =>
          next &&
          onChange(
            withCapability(agent, capability, next as (typeof choices)[number]),
          )
        }
      >
        {choices.map((choice) => (
          <ToggleGroupItem key={choice} value={choice}>
            {states[choice]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
