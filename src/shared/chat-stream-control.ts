import { sendRuntimeRequest } from "./runtime-messages";

export const ABORT_CHAT_STREAMS = "ai-stream.abort-chats";

type AbortChatStreamsRequest = {
  type: typeof ABORT_CHAT_STREAMS;
  chatIds: string[];
};

export async function abortChatStreams(chatIds: Iterable<string>) {
  await sendRuntimeRequest<void>(
    {
      type: ABORT_CHAT_STREAMS,
      chatIds: [...chatIds],
    } satisfies AbortChatStreamsRequest,
    "Chat stream cancellation",
  );
}
