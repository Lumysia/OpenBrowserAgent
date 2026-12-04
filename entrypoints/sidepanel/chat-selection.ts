import { useEffect, useReducer } from "react";
import type { Chat, ChatSummary } from "../../src/shared/types";
import { createChatDraft } from "./chat-state-actions";

type ChatSelection = {
  activeChatId: string;
  draftChat?: Chat;
  openCount: number;
};

export type ChatSelectionAction =
  | { type: "create"; chat: Chat }
  | { type: "open"; chatId: string; request?: boolean }
  | { type: "listChanged"; chats: ChatSummary[]; draft: Chat };

export function chatSelectionReducer(
  state: ChatSelection,
  action: ChatSelectionAction,
): ChatSelection {
  if (action.type === "create")
    return { ...state, activeChatId: action.chat.id, draftChat: action.chat };
  if (action.type === "open")
    return {
      activeChatId: action.chatId,
      draftChat:
        state.draftChat?.id === action.chatId ? state.draftChat : undefined,
      openCount: state.openCount + (action.request ? 1 : 0),
    };
  const stored = (id: string | undefined) =>
    !!id && action.chats.some((chat) => chat.id === id);
  const draftId = state.draftChat?.id;
  if (state.activeChatId !== draftId && !stored(state.activeChatId))
    return {
      ...state,
      activeChatId: action.draft.id,
      draftChat: action.draft,
    };
  return stored(draftId) ? { ...state, draftChat: undefined } : state;
}

export function initialChatSelection(title: string): ChatSelection {
  const draftChat = createChatDraft(title);
  return { activeChatId: draftChat.id, draftChat, openCount: 0 };
}

export function useChatSelection(
  chats: ChatSummary[] | undefined,
  newChatTitle: string,
) {
  const [selection, dispatch] = useReducer(
    chatSelectionReducer,
    newChatTitle,
    initialChatSelection,
  );
  useEffect(() => {
    if (!chats) return;
    dispatch({
      type: "listChanged",
      chats,
      draft: createChatDraft(newChatTitle),
    });
  }, [chats, newChatTitle]);
  return [selection, dispatch] as const;
}
