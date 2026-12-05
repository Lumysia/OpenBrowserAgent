import { Bot, Square } from "lucide-react";
import { abortChatStreams } from "../../src/shared/chat-stream-control";
import { Button } from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";

export function OutsideChatNote({
  chatId,
  title,
  running,
}: {
  chatId: string;
  title: string;
  running: boolean;
}) {
  const t = useMessages();
  const l = t.localAgents;
  return (
    <div className="composer-card" role="status">
      <div className="composer-card-header">
        <strong>
          <Bot size={15} aria-hidden="true" />
          {title || l.title}
        </strong>
        <small>{running ? l.chatRunning : l.chatEnded}</small>
      </div>
      {running ? (
        <div className="composer-card-actions">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void abortChatStreams([chatId])}
          >
            <Square size={14} /> {l.stop}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
