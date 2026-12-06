import type { ChatMessage } from "../../src/shared/types";

export function assistantMessageText(message: ChatMessage) {
  if (message.role !== "assistant") return "";
  const contentFallback = assistantMessageContentFallback(message);
  const partText = assistantPartText(message);
  return [contentFallback, partText].filter(Boolean).join("").trim();
}

export function assistantMessageContentFallback(message: ChatMessage) {
  const content = message.content.trim();
  if (message.role !== "assistant" || !content || !message.parts?.length)
    return !message.parts?.length ? content : "";
  const partText = assistantPartText(message).trim();
  return partText.includes(content) ? "" : content;
}

function assistantPartText(message: ChatMessage) {
  return (message.parts || [])
    .filter((part) => part.type === "text")
    .map((part) => part.text || "")
    .join("")
    .trim();
}

export function assistantReplyText(message: ChatMessage) {
  if (message.role !== "assistant") return "";
  return [
    assistantMessageContentFallback(message),
    ...(message.parts || [])
      .filter((part) => part.type === "text")
      .map((part) => part.text || ""),
  ]
    .map((text) => text.trim())
    .filter(Boolean)
    .join("\n\n");
}
