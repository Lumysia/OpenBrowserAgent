import { useLocale } from "../../src/ui/messages";
import { formatMessageTime } from "./format";

export function AssistantModelMeta({
  modelLabel,
  createdAt,
}: {
  modelLabel?: string;
  createdAt?: number;
}) {
  const locale = useLocale();
  const time = createdAt ? formatMessageTime(locale, createdAt) : "";
  if (!modelLabel && !time) return null;
  return (
    <span className="assistant-model-meta">
      {modelLabel && <span className="assistant-model-name">{modelLabel}</span>}
      {time && <span>{modelLabel ? `\u00a0· ${time}` : time}</span>}
    </span>
  );
}
