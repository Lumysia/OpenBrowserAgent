import { Check, EyeOff, Power, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import { QUICK_FEEDBACK_MS } from "../../shared/config";
import { SIDE_PANEL_TASK } from "../../shared/side-panel-handoff";
import {
  SMART_BAR_ACTION,
  smartBarSkillAction,
  type SmartBarItem,
} from "../../shared/smart-bar";
import type { SmartBarPageConfig } from "../../shared/smart-bar-protocol";
import {
  Button,
  IconTooltip,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../ui/components";
import type { SelectionSnapshot } from "../selection";
import { copyText } from "../writeback";
import { itemTitle } from "./action-titles";
import {
  hideOnThisSite,
  openInSidePanel,
  skillIcon,
  SMART_BAR_ICONS,
  turnOffSmartBar,
} from "./page-actions";
import type { SmartBarStore } from "./store";
import { onTrusted } from "./trusted";
import { ICON_SIZE } from "./icon-sizes";
import { formatMessage } from "../../shared/text";

export function SmartBarToolbar({
  store,
  snapshot,
  config,
  autoFocus,
}: {
  store: SmartBarStore;
  snapshot: SelectionSnapshot;
  config: SmartBarPageConfig;
  autoFocus: boolean;
}) {
  const t = config.messages;
  const { items } = config;
  const [copied, setCopied] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (autoFocus) toolbarRef.current?.querySelector("button")?.focus();
  }, [autoFocus]);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(store.hide, QUICK_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copied, store]);

  const run = (item: SmartBarItem) => {
    if ("skill" in item) return store.run(smartBarSkillAction(item.skill));
    const { action } = item;
    if (action === SMART_BAR_ACTION.translate)
      return store.run(SMART_BAR_ACTION.translate);
    if (action === SMART_BAR_ACTION.ask || action === SMART_BAR_ACTION.search) {
      void openInSidePanel({
        task:
          action === SMART_BAR_ACTION.ask
            ? SIDE_PANEL_TASK.ask
            : SIDE_PANEL_TASK.searchWeb,
        text: snapshot.text,
      });
      return store.hide();
    }
    void copyText(snapshot.text).then(setCopied);
  };

  return (
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-label={t.barLabel}
      className="smart-bar-toolbar page-surface"
      onKeyDown={onTrusted(moveFocus)}
    >
      {items.map((item) => {
        const key = "skill" in item ? `skill:${item.skill}` : item.action;
        const done =
          copied && "action" in item && item.action === SMART_BAR_ACTION.copy;
        const Icon = done
          ? Check
          : "skill" in item
            ? skillIcon(item.skill)
            : SMART_BAR_ICONS[item.action];
        const label = done ? t.copied : itemTitle(item, config);
        return (
          <IconTooltip key={key} label={label} side="top">
            <Button
              variant="ghost"
              size="icon"
              className="smart-bar-icon-button"
              aria-label={label}
              onClick={onTrusted(() => run(item))}
            >
              <Icon size={ICON_SIZE.action} />
            </Button>
          </IconTooltip>
        );
      })}
      <span className="smart-bar-divider" aria-hidden="true" />
      <CloseMenu store={store} config={config} />
    </div>
  );
}

function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (!step) return;
  const buttons = [...event.currentTarget.querySelectorAll("button")];
  const index = buttons.indexOf(event.target as HTMLButtonElement);
  if (index < 0) return;
  event.preventDefault();
  buttons[(index + step + buttons.length) % buttons.length].focus();
}

function CloseMenu({
  store,
  config,
}: {
  store: SmartBarStore;
  config: SmartBarPageConfig;
}) {
  const t = config.messages;
  const open = useSyncExternalStore(
    store.subscribe,
    () => store.getState().popoverOpen,
  );
  const byPointer = useRef(false);
  const choose = (action: () => Promise<unknown>) => {
    void action();
    store.hide();
  };
  return (
    <Popover open={open} onOpenChange={store.setPopoverOpen}>
      <IconTooltip label={t.closeMenu} side="top">
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="smart-bar-icon-button"
            aria-label={t.closeMenu}
            aria-haspopup="menu"
            onPointerDown={() => (byPointer.current = true)}
            onKeyDown={() => (byPointer.current = false)}
          >
            <X size={ICON_SIZE.action} />
          </Button>
        </PopoverTrigger>
      </IconTooltip>
      <PopoverContent
        className="smart-bar-menu"
        side="bottom"
        align="end"
        role="menu"
        onOpenAutoFocus={(event) => {
          if (!byPointer.current) return;
          event.preventDefault();
          (event.currentTarget as HTMLElement | null)?.focus();
        }}
        onKeyDown={moveMenuFocus}
      >
        <Button
          variant="ghost"
          size="sm"
          className="smart-bar-menu-item"
          role="menuitem"
          onPointerMove={focusMenuItem}
          onPointerLeave={blurMenuItem}
          onClick={onTrusted(() => choose(hideOnThisSite))}
        >
          <EyeOff size={ICON_SIZE.control} />
          <span className="smart-bar-menu-label">
            {formatMessage(t.hideOnSite, { site: config.hideSite })}
          </span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="smart-bar-menu-item"
          role="menuitem"
          onPointerMove={focusMenuItem}
          onPointerLeave={blurMenuItem}
          onClick={onTrusted(() => choose(turnOffSmartBar))}
        >
          <Power size={ICON_SIZE.control} />
          <span className="smart-bar-menu-label">{t.turnOff}</span>
        </Button>
      </PopoverContent>
    </Popover>
  );
}

function focusMenuItem(event: { currentTarget: HTMLElement }) {
  if (event.currentTarget !== activeElementOf(event.currentTarget))
    event.currentTarget.focus();
}

function blurMenuItem(event: { currentTarget: HTMLElement }) {
  event.currentTarget.closest<HTMLElement>('[role="menu"]')?.focus();
}

function moveMenuFocus(event: KeyboardEvent<HTMLDivElement>) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const items = [
    ...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'),
  ];
  const index = items.indexOf(
    activeElementOf(event.currentTarget) as HTMLElement,
  );
  items[(index + step + items.length) % items.length]?.focus();
}

function activeElementOf(node: Node) {
  return (node.getRootNode() as Document | ShadowRoot).activeElement;
}
