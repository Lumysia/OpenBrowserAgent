import type { ChatMessage, UploadedAttachment } from "../../src/shared/types";

export function messageAttachments(
  message: ChatMessage,
  activeAttachments: UploadedAttachment[],
  sentAttachments: UploadedAttachment[],
) {
  const metadataAttachments = Array.isArray(
    message.metadata?.uploadedAttachments,
  )
    ? (message.metadata.uploadedAttachments as UploadedAttachment[])
    : [];
  const loaded = (attachment: UploadedAttachment) =>
    activeAttachments.find((item) => item.id === attachment.id) ||
    sentAttachments.find((item) => item.id === attachment.id) ||
    (attachment.dataUrl || attachment.text !== undefined
      ? attachment
      : undefined);
  const display = (
    metadataAttachments.length ? metadataAttachments : sentAttachments
  ).map((attachment) => loaded(attachment) || attachment);
  return {
    display,
    available: display.filter((attachment) => !!loaded(attachment)),
    missing: display.filter((attachment) => !loaded(attachment)),
  };
}
