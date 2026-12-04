import type { ChatMessage } from "../shared/types";

export function withTurnContext(
  messages: ChatMessage[],
  notes: Array<string | false | undefined>,
) {
  const added = notes.filter(Boolean).join("\n\n");
  const index = messages.length - 1;
  const message = messages[index];
  if (!added || message?.role !== "user") return messages;
  const context =
    typeof message.metadata?.context === "string"
      ? message.metadata.context
      : "";
  const next = [...messages];
  next[index] = {
    ...message,
    metadata: {
      ...message.metadata,
      context: [context, added].filter(Boolean).join("\n\n"),
    },
  };
  return next;
}
