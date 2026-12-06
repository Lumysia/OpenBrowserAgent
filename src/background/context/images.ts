import type { AgentMessage } from "@earendil-works/pi-agent-core";

export const KEPT_IMAGES = 2;

export const SPENT_IMAGE =
  "[This image is no longer in context: only the two newest images are kept. Take a new screenshot, or read the image again, if you need to see it.]";

export function spentImageText(text: string) {
  return `${text}\n${SPENT_IMAGE}`;
}

export function receivedNote(at: number) {
  return `Image received at ${new Date(at).toISOString().slice(0, 19)}Z.`;
}

const hasImage = (message: AgentMessage) =>
  message.role === "toolResult" &&
  message.content.some((part) => part.type === "image");

export function spendImages(messages: AgentMessage[]): AgentMessage[] {
  const answered = messages.findLastIndex(
    (message) => message.role === "assistant",
  );
  const shown = messages.flatMap((message, index) =>
    hasImage(message) ? [index] : [],
  );
  const unseen = shown.filter((index) => index > answered).length;
  const kept = new Set(shown.slice(-Math.max(KEPT_IMAGES, unseen)));
  return messages.map((message, index) =>
    message.role === "toolResult" && hasImage(message) && !kept.has(index)
      ? {
          ...message,
          content: [
            {
              type: "text" as const,
              text: spentImageText(
                message.content
                  .flatMap((part) => (part.type === "text" ? [part.text] : []))
                  .join("\n"),
              ),
            },
          ],
        }
      : message,
  );
}
