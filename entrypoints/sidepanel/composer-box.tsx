import { Plus, Send, Square } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ClipboardEvent } from "react";
import {
  Button,
  IconTooltip,
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
  Textarea,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "../../src/ui/components";
import { AddContextMenu } from "./composer-menus";
import { ComposerSelectors } from "./composer-selectors";
import { ADD_MENU_VIEW, COMPOSER_MENU } from "./sidepanel-menu-state";
import { useChat, useComposer } from "./sidepanel-providers";
import { SkillPickerList, useSlashSkillPicker } from "./skill-picker";
import { insertTabMention } from "./tab-mention";
import { tabTitle } from "./tab-display";
import { TabMentionList } from "./tab-mention-list";
import { useTabMentionPicker } from "./use-tab-mention-picker";
import { useMessages } from "../../src/ui/messages";

const SLASH_PICKER_ID = "slash-skill-picker";
const MENTION_PICKER_ID = "mention-tab-picker";

export function ComposerBox({ onPickFiles }: { onPickFiles: () => void }) {
  const t = useMessages();
  const { streaming, editingMessageId, cancelEditMessage } = useChat();
  const {
    input,
    setInput,
    composerRef,
    openMenu,
    setOpenMenu,
    setAddMenuView,
    skills,
    pickSkill,
    availableTabs,
    attachedTabs,
    loadAvailableTabs,
    attachTab,
    attachFiles,
    send,
    stop,
  } = useComposer();

  function attachFromClipboard(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = Array.from(event.clipboardData.files).filter(
      (file) => file.size > 0,
    );
    if (!files.length) return;
    event.preventDefault();
    attachFiles(files).catch(() => undefined);
  }

  const slash = useSlashSkillPicker({
    input,
    skills,
    onPick: (skill) => {
      pickSkill(skill);
      composerRef.current?.focus();
    },
  });

  const [caret, setCaret] = useState(0);
  const pickedCaret = useRef<number>(undefined);
  useLayoutEffect(() => {
    const picked = pickedCaret.current;
    if (picked === undefined) return;
    pickedCaret.current = undefined;
    composerRef.current?.setSelectionRange(picked, picked);
  });
  const mention = useTabMentionPicker({
    input,
    caret,
    tabs: availableTabs,
    loadTabs: loadAvailableTabs,
    onPick: (tab, trigger) => {
      const next = insertTabMention(input, trigger, tabTitle(tab, t));
      pickedCaret.current = next.caret;
      setInput(next.text);
      attachTab(tab);
      setCaret(next.caret);
      composerRef.current?.focus();
    },
  });
  const picker = slash.open ? slash : mention.open ? mention : undefined;
  const pickerId = slash.open ? SLASH_PICKER_ID : MENTION_PICKER_ID;

  return (
    <Popover
      open={!!picker}
      onOpenChange={(open) => !open && picker?.dismiss()}
    >
      <PopoverAnchor asChild>
        <div className="composer-box">
          <Textarea
            autoGrow
            ref={composerRef}
            value={input}
            aria-label={t.sidepanel.whatDoYouWant}
            placeholder={t.sidepanel.whatDoYouWant}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={!!picker}
            aria-controls={picker ? pickerId : undefined}
            aria-activedescendant={
              picker?.matches.length
                ? `${pickerId}-${picker.activeIndex}`
                : undefined
            }
            onChange={(event) => {
              setInput(event.target.value);
              setCaret(event.target.selectionStart);
            }}
            onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
            onPaste={attachFromClipboard}
            onKeyDown={(event) => {
              if (slash.onKeyDown(event) || mention.onKeyDown(event)) return;
              if (
                event.key === "Escape" &&
                editingMessageId &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                cancelEditMessage();
                return;
              }
              if (
                event.key === "Enter" &&
                !event.nativeEvent.isComposing &&
                !event.shiftKey &&
                !event.metaKey &&
                !event.ctrlKey
              ) {
                event.preventDefault();
                send();
              }
            }}
          />
          <div className="composer-controls">
            <div className="composer-left">
              <Popover
                open={openMenu === COMPOSER_MENU.add}
                onOpenChange={(open) => {
                  if (open) {
                    setAddMenuView(ADD_MENU_VIEW.menu);
                    setOpenMenu(COMPOSER_MENU.add);
                  } else {
                    setOpenMenu(null);
                  }
                }}
              >
                <Tooltip>
                  <TooltipTrigger asChild>
                    <PopoverTrigger asChild>
                      <Button
                        className="composer-icon-button"
                        variant="outline"
                        size="icon"
                        aria-label={t.common.add}
                        disabled={streaming}
                      >
                        <Plus size={20} />
                      </Button>
                    </PopoverTrigger>
                  </TooltipTrigger>
                  <TooltipContent>{t.common.add}</TooltipContent>
                </Tooltip>
                <PopoverContent
                  side="top"
                  align="start"
                  className="add-context-popover-content"
                >
                  <AddContextMenu onPickFiles={onPickFiles} />
                </PopoverContent>
              </Popover>
            </div>
            <ComposerSelectors />
            {streaming ? (
              <>
                <IconTooltip label={t.sidepanel.stop}>
                  <Button
                    className="send-button stop-button"
                    variant="secondary"
                    aria-label={t.sidepanel.stop}
                    onClick={stop}
                  >
                    <Square size={18} />
                  </Button>
                </IconTooltip>
                <IconTooltip label={t.sidepanel.queueMessage}>
                  <Button
                    className="send-button"
                    aria-label={t.sidepanel.queueMessage}
                    onClick={send}
                  >
                    <Send size={20} />
                  </Button>
                </IconTooltip>
              </>
            ) : (
              <IconTooltip label={t.sidepanel.send}>
                <Button
                  className="send-button"
                  aria-label={t.sidepanel.send}
                  onClick={send}
                >
                  <Send size={20} />
                </Button>
              </IconTooltip>
            )}
          </div>
        </div>
      </PopoverAnchor>
      <PopoverContent
        side="top"
        align="start"
        className="add-context-popover-content slash-skill-popover-content"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (composerRef.current?.contains(event.target as Node))
            event.preventDefault();
        }}
      >
        <div className="add-context-menu">
          {slash.open ? (
            <SkillPickerList
              id={SLASH_PICKER_ID}
              skills={slash.matches}
              activeIndex={slash.activeIndex}
              onHover={slash.setActiveIndex}
              onPick={slash.pick}
            />
          ) : (
            <TabMentionList
              id={MENTION_PICKER_ID}
              tabs={mention.matches}
              selectedIds={attachedTabs.map((tab) => tab.id)}
              activeIndex={mention.activeIndex}
              onHover={mention.setActiveIndex}
              onPick={mention.pick}
            />
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
