import type { ChatMessage, ChatSource, ImageGenerationJob } from "./types";

export type ChatMeta = {
  id: string;
  title: string;
  agentId?: string;
  kind?: "normal" | "subagent";
  parentChatId?: string;
  parentMessageId?: string;
  parentToolCallId?: string;
  childChatIds?: string[];
  taskId?: string;
  pinnedAt?: number;
  createdAt: number;
  updatedAt: number;
};

export type ChatContent = {
  messages: ChatMessage[];
  imageGenerationJobs?: ImageGenerationJob[];
  sources?: ChatSource[];
};

export type Chat = ChatMeta & ChatContent;

export type ChatSummary = ChatMeta & {
  messageCount: number;
  running?: boolean;
  attachmentIds?: string[];
};
