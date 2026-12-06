import { Check, Copy, GitBranch } from "lucide-react";
import { useEffect, useState } from "react";
import { COPY_FEEDBACK_MS } from "../../src/shared/config";
import type { ChatMessage } from "../../src/shared/types";
import { Button, IconTooltip } from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import { cn } from "../../src/ui/utils";
import { AssistantModelMeta } from "./assistant-model-meta";
import { MessageRunInfo } from "./message-run-info";

export function AnswerFooter({
  text,
  onFork,
  runInfo,
  modelLabel,
  createdAt,
}: {
  text?: string;
  onFork?: () => void;
  runInfo?: { message: ChatMessage; chatMessages: ChatMessage[] };
  modelLabel?: string;
  createdAt?: number;
}) {
  const t = useMessages();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const timeout = window.setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  function copyText() {
    if (!text) return;
    navigator.clipboard
      .writeText(text)
      .then(() => setCopied(true))
      .catch(() => undefined);
  }

  return (
    <div className="assistant-actions">
      <div className="message-actions assistant-action-buttons">
        {text && (
          <IconTooltip label={copied ? t.common.copied : t.common.copy}>
            <Button
              variant="ghost"
              size="icon"
              className={cn("copy-message", copied && "copied")}
              aria-label={copied ? t.common.copied : t.common.copy}
              onClick={copyText}
            >
              {copied ? <Check /> : <Copy />}
            </Button>
          </IconTooltip>
        )}
        {onFork && (
          <IconTooltip label={t.sidepanel.forkChat}>
            <Button
              variant="ghost"
              size="icon"
              className="copy-message"
              aria-label={t.sidepanel.forkChat}
              onClick={onFork}
            >
              <GitBranch />
            </Button>
          </IconTooltip>
        )}
        {runInfo && (
          <MessageRunInfo
            message={runInfo.message}
            chatMessages={runInfo.chatMessages}
          />
        )}
      </div>
      <AssistantModelMeta modelLabel={modelLabel} createdAt={createdAt} />
    </div>
  );
}
