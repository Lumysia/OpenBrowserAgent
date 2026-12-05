import { useEffect, useState } from "react";
import { Bot, Loader2, Plug, Square, Trash2 } from "lucide-react";
import { abortChatStreams } from "../../src/shared/chat-stream-control";
import {
  OUTSIDE_AGENT_ACCESS,
  type OutsideAgent,
  type OutsideAgentAccess,
} from "../../src/shared/outside-agents";
import {
  OUTSIDE_HOST_STATE,
  sendOutsideAgentsRequest,
  type DetectedOutsideAgent,
  type OutsideAgentDetection,
  type OutsideAgentPreview,
  type OutsideAgentsStatus,
} from "../../src/shared/outside-agents-runtime";
import { errorMessage } from "../../src/shared/error-message";
import { storage } from "../../src/shared/storage";
import {
  Accordion,
  Badge,
  Button,
  CardDescription,
  Feedback,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingSwitch,
  SettingsAccordionItem,
  SettingsPageHeader,
  SettingsSection,
  SettingsSummary,
  ConfirmButton,
} from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import { useStoredState } from "../../src/ui/useStoredState";
import { BridgeInstallCommand, CommandLine } from "./bridge-install-command";

const RECHECK_MS = 3000;
const STATUS_MS = 2000;

function usePolling<T>(
  read: () => Promise<T>,
  intervalMs: number,
  active = true,
) {
  const [value, setValue] = useState<T>();
  useEffect(() => {
    if (!active) return;
    let stopped = false;
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      read().then(
        (next) => !stopped && setValue(next),
        () => undefined,
      );
    };
    tick();
    const timer = setInterval(tick, intervalMs);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [active, intervalMs, read]);
  return value;
}

const detect = () =>
  sendOutsideAgentsRequest<OutsideAgentDetection>({ operation: "detect" });
const status = () =>
  sendOutsideAgentsRequest<OutsideAgentsStatus>({ operation: "status" });

export function LocalAgentsPage() {
  const t = useMessages();
  const l = t.localAgents;
  const [stored] = useStoredState(storage.outsideAgents);
  const entries = stored || [];
  const [ready, setReady] = useState<OutsideAgentDetection>();
  const polled = usePolling(detect, RECHECK_MS, !ready);
  const detection = ready || polled;
  useEffect(() => {
    if (polled?.host === OUTSIDE_HOST_STATE.ready) setReady(polled);
  }, [polled]);
  const live = usePolling(status, STATUS_MS);
  const agents = listedAgents(detection?.agents || [], entries);

  return (
    <div className="stack">
      <SettingsPageHeader
        icon={<Bot />}
        title={l.title}
        description={l.description}
      />
      {!detection ? (
        <CardDescription>{l.checking}</CardDescription>
      ) : detection.host !== OUTSIDE_HOST_STATE.ready ? (
        <SettingsSection
          icon={<Plug />}
          title={l.connectorTitle}
          description={
            detection.host === OUTSIDE_HOST_STATE.outdated
              ? l.connectorOutdated
              : l.connectorMissing
          }
          contentClassName="stack"
        >
          <BridgeInstallCommand />
        </SettingsSection>
      ) : (
        <Accordion type="multiple" className="stack">
          {agents.map((agent) => (
            <LocalAgentRow
              key={agent.id}
              agent={agent}
              entry={entries.find((entry) => entry.id === agent.id)}
              chatIds={(live?.sessions || []).flatMap((session) =>
                session.agentId === agent.id && session.chatId
                  ? [session.chatId]
                  : [],
              )}
            />
          ))}
        </Accordion>
      )}
    </div>
  );
}

function listedAgents(
  detected: DetectedOutsideAgent[],
  entries: OutsideAgent[],
): DetectedOutsideAgent[] {
  return [
    ...detected,
    ...entries
      .filter((entry) => !detected.some((agent) => agent.id === entry.id))
      .map((entry) => ({
        id: entry.id,
        name: entry.name,
        installed: false,
        version: "",
      })),
  ];
}

function LocalAgentRow({
  agent,
  entry,
  chatIds,
}: {
  agent: DetectedOutsideAgent;
  entry?: OutsideAgent;
  chatIds: string[];
}) {
  const t = useMessages();
  const l = t.localAgents;
  const [leftover, setLeftover] = useState(false);
  const update = (patch: Partial<OutsideAgent>) =>
    void storage.outsideAgents.update((items) =>
      items.map((item) =>
        item.id === agent.id ? { ...item, ...patch } : item,
      ),
    );
  const disconnect = async () => {
    const result = await sendOutsideAgentsRequest<{ removed: boolean }>({
      operation: "disconnect",
      agent: agent.id,
    });
    setLeftover(!result.removed && agent.installed);
  };

  return (
    <SettingsAccordionItem
      value={agent.id}
      chevronLabel={agent.name}
      contentClassName="stack"
      summary={
        <SettingsSummary
          icon={<Bot size={18} />}
          title={agent.name}
          badges={
            <>
              {entry ? <Badge>{l.connected}</Badge> : null}
              {chatIds.length ? (
                <Badge data-tone="running">{l.driving}</Badge>
              ) : null}
            </>
          }
          description={agent.installed ? agent.version : l.notFound}
        />
      }
      actions={
        chatIds.length ? (
          <Button
            variant="outline"
            onClick={() => void abortChatStreams(chatIds)}
          >
            <Square size={14} /> {l.stop}
          </Button>
        ) : entry ? undefined : (
          <ConnectButton agent={agent} onConnected={() => setLeftover(false)} />
        )
      }
    >
      {entry ? (
        <>
          <Label>
            {l.access}
            <Select
              value={entry.access}
              onValueChange={(access) =>
                update({ access: access as OutsideAgentAccess })
              }
            >
              <SelectTrigger aria-label={l.access}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={OUTSIDE_AGENT_ACCESS.act}>
                  {l.canAct}
                </SelectItem>
                <SelectItem value={OUTSIDE_AGENT_ACCESS.read}>
                  {l.readOnly}
                </SelectItem>
              </SelectContent>
            </Select>
          </Label>
          <CardDescription>{l.accessDescription}</CardDescription>
          <SettingSwitch
            variant="field"
            title={t.options.agentCapabilityRows.scripts.label}
            description={t.options.agentCapabilityRows.scripts.description}
            checked={entry.scripts}
            onChange={(scripts) => update({ scripts })}
          />
          <CardDescription>{l.restartHint(agent.name)}</CardDescription>
          <div className="row">
            <ConfirmButton
              confirmLabel={t.common.confirm}
              cancelLabel={t.common.cancel}
              onConfirm={() => void disconnect()}
            >
              <Trash2 size={15} /> {l.disconnect}
            </ConfirmButton>
          </div>
        </>
      ) : leftover ? (
        <Feedback>{l.leftover(agent.name)}</Feedback>
      ) : !agent.installed ? (
        <CardDescription>{l.notFoundHint(agent.name)}</CardDescription>
      ) : null}
    </SettingsAccordionItem>
  );
}

function ConnectButton({
  agent,
  onConnected,
}: {
  agent: DetectedOutsideAgent;
  onConnected(): void;
}) {
  const t = useMessages();
  const l = t.localAgents;
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const show = (next: boolean) => {
    setOpen(next);
    setError("");
    if (!next) return;
    sendOutsideAgentsRequest<OutsideAgentPreview>({
      operation: "preview",
      agent: agent.id,
    }).then(
      (result) => setPreview(result.command.join(" ")),
      (cause) => setError(errorMessage(cause)),
    );
  };
  const connect = async () => {
    setBusy(true);
    setError("");
    try {
      await sendOutsideAgentsRequest({
        operation: "connect",
        agent: agent.id,
        name: agent.name,
      });
      setOpen(false);
      onConnected();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  if (!agent.installed)
    return (
      <Button unavailableReason={l.notFoundHint(agent.name)}>
        {l.connect}
      </Button>
    );
  return (
    <Popover open={open} onOpenChange={show}>
      <PopoverTrigger asChild>
        <Button>{l.connect}</Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        role="dialog"
        className="confirm-popover confirm-popover-wide"
      >
        <strong>{l.connect}</strong>
        <p>{l.connectPreview(agent.name)}</p>
        <CommandLine command={preview || "…"} />
        <p>{l.restartHint(agent.name)}</p>
        {error ? (
          <Feedback error>
            {l.connectFailed(agent.name)}: {error}
          </Feedback>
        ) : null}
        <div className="confirm-popover-actions">
          <Button variant="secondary" size="sm" onClick={() => show(false)}>
            {t.common.cancel}
          </Button>
          <Button
            size="sm"
            disabled={busy || !preview}
            onClick={() => void connect()}
          >
            {busy ? <Loader2 className="spin" size={14} /> : null}
            {busy ? l.connecting : l.connect}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
