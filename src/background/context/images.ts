import type { AgentMessage } from "@earendil-works/pi-agent-core";

export const SPENT_IMAGE =
  "[This image was shown for one step and is no longer in context. Take a new screenshot, or read the image again, if you need to see it.]";

export function spentImageText(text: string) {
  return `${text}\n${SPENT_IMAGE}`;
}

export function receivedNote(at: number) {
  return `Image received at ${new Date(at).toISOString().slice(0, 19)}Z.`;
}

export function spendImages(messages: AgentMessage[]): AgentMessage[] {
  const answered = messages.findLastIndex(
    (message) => message.role === "assistant",
  );
  return messages.map((message, index) =>
    index < answered &&
    message.role === "toolResult" &&
    message.content.some((part) => part.type === "image")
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
