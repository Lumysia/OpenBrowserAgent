import type { TeachController } from "./teach/use-teach";
import {
  createContext,
  useContext,
  type ReactNode,
  type RefObject,
} from "react";
import type {
  Agent,
  AttachmentTab,
  Chat,
  ChatMessage,
  ChatSummary,
  ModelConfig,
  PickedSkill,
  Preferences,
  QuestionToolAnswer,
  SelectedElement,
  SelectedText,
  UploadedAttachment,
} from "../../src/shared/types";
import type { StoppedRuns } from "./run-state";
import type { AddMenuView, ComposerMenu } from "./sidepanel-menu-state";
import type {
  FileHandler,
  MessageAttachmentHandler,
  ReplaceAttachmentHandler,
} from "./sidepanel-view-types";
import type { SummariesUpdater } from "./use-chats";
import type { CurrentChatStatus } from "./use-current-chat";
import type { QueuedMessage } from "./use-queued-messages";

export type ChatSuggestion = { name: string; title: string };

type ChatState = {
  suggestions: ChatSuggestion[];
  runSuggestion: (name: string) => void;
  chats: ChatSummary[];
  activeChatId: string;
  currentChat?: Chat;
  currentChatStatus: CurrentChatStatus;
  agent: Agent;
  streaming: boolean;
  activeAssistantMessageId?: string;
  stoppedRuns: StoppedRuns;
  unreadCompletedChatIds: Record<string, true>;
  sentAttachmentPreviews: Record<string, UploadedAttachment[]>;
  activeAttachments: UploadedAttachment[];
  editingMessageId?: string;
  setChats: SummariesUpdater;
  loadChat: (chatId: string) => Promise<Chat | undefined>;
  retryChat: () => void;
  createChat: () => void;
  importChat: (chat: Chat) => void;
  closeChat: (chatId: string) => void;
  selectChat: (chatId: string) => void;
  editMessage: MessageAttachmentHandler;
  cancelEditMessage: () => void;
  resendMessage: MessageAttachmentHandler;
  forkMessage: (message: ChatMessage, partId?: string) => void;
  replaceAttachment: ReplaceAttachmentHandler;
  answerQuestion: (toolCallId: string, answers: QuestionToolAnswer[]) => void;
  continueChat: () => void;
};

type ComposerState = {
  input: string;
  setInput: (value: string) => void;
  composerRef: RefObject<HTMLTextAreaElement | null>;
  openMenu: ComposerMenu | null;
  setOpenMenu: (value: ComposerMenu | null) => void;
  addMenuView: AddMenuView;
  setAddMenuView: (value: AddMenuView) => void;
  preferences?: Preferences;
  setPreferences: (
    value: Preferences | ((previous: Preferences) => Preferences),
  ) => void;
  configuredModels: ModelConfig[];
  agents: Agent[];
  skills: PickedSkill[];
  selectedSkills: PickedSkill[];
  toggleSkill: (skill: PickedSkill) => void;
  removeSkill: (skillId: string) => void;
  pickSkill: (skill: PickedSkill) => void;
  availableTabs: AttachmentTab[];
  attachedTabs: AttachmentTab[];
  activeTabAttachable: boolean;
  showAllTabsPicker: () => void;
  loadAvailableTabs: () => void;
  attachTab: (tab: AttachmentTab) => void;
  toggleAttachedTab: (tab: AttachmentTab) => void;
  attachActiveTab: () => Promise<void>;
  removeAttachedTab: (tabId: number) => void;
  selectedElements: SelectedElement[];
  setSelectedElements: (value: SelectedElement[]) => void;
  selectElement: () => Promise<void>;
  selectedTexts: SelectedText[];
  removeSelectedText: (selection: SelectedText) => void;
  pendingAttachments: UploadedAttachment[];
  attachmentNotice: string;
  attachFiles: FileHandler;
  removeAttachment: (id: string) => void;
  queuedMessages: QueuedMessage[];
  deleteQueuedMessage: (id: string) => void;
  editQueuedMessage: (message: QueuedMessage) => void;
  consentPrompt?: ReactNode;
  teach: TeachController;
  send: () => void;
  stop: () => void;
};

const ChatContext = createContext<ChatState | null>(null);
const ComposerContext = createContext<ComposerState | null>(null);

export function SidepanelProviders({
  chat,
  composer,
  children,
}: {
  chat: ChatState;
  composer: ComposerState;
  children: ReactNode;
}) {
  return (
    <ChatContext.Provider value={chat}>
      <ComposerContext.Provider value={composer}>
        {children}
      </ComposerContext.Provider>
    </ChatContext.Provider>
  );
}

export function useChat() {
  const value = useContext(ChatContext);
  if (!value) throw new Error("ChatContext is missing");
  return value;
}

export function useComposer() {
  const value = useContext(ComposerContext);
  if (!value) throw new Error("ComposerContext is missing");
  return value;
}
