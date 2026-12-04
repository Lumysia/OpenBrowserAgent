import { getBrowserApi } from "../browser-api";
import { CODE_RUN_LIMITS } from "../config";
import { CODE_SANDBOX_PATH } from "./paths";
import {
  CODE_ISOLATION,
  CODE_RUN_STOP,
  CODE_SANDBOX_MESSAGE,
  stoppedResult,
  type CodeRunResult,
  type CodeSandboxInit,
  type CodeSandboxReady,
  type CodeSandboxResult,
} from "./protocol";
import type { CodeRunner } from "./run-queue";

const DEAD_FRAME =
  "The code sandbox page stopped answering; it starts again for the next run.";

export async function startFrame(
  init: CodeSandboxInit,
  onDead: () => void,
): Promise<CodeRunner | undefined> {
  const iframe = document.createElement("iframe");
  iframe.hidden = true;
  const channel = new MessageChannel();
  const port = channel.port1;
  const close = () => {
    iframe.remove();
    port.close();
  };
  let ready: CodeSandboxReady;
  try {
    ready = await new Promise<CodeSandboxReady>((resolve, reject) => {
      const timer = setTimeout(
        () =>
          reject(
            new Error(
              `the page did not start within ${CODE_RUN_LIMITS.frameReadyTimeoutMs} ms`,
            ),
          ),
        CODE_RUN_LIMITS.frameReadyTimeoutMs,
      );
      port.onmessage = (event: MessageEvent<CodeSandboxReady>) => {
        if (event.data?.type !== CODE_SANDBOX_MESSAGE.ready) return;
        clearTimeout(timer);
        resolve(event.data);
      };
      iframe.addEventListener(
        "load",
        () => iframe.contentWindow?.postMessage(init, "*", [channel.port2]),
        { once: true },
      );
      iframe.src = getBrowserApi().runtime.getURL(`/${CODE_SANDBOX_PATH.page}`);
      document.body.append(iframe);
    });
  } catch (error) {
    close();
    throw error;
  }
  if (!ready.isolated) {
    close();
    return undefined;
  }
  if (ready.error) {
    close();
    throw new Error(ready.error);
  }

  const pending = new Map<string, (result: CodeRunResult) => void>();
  let dead = false;
  const die = () => {
    if (dead) return;
    dead = true;
    close();
    onDead();
    for (const finish of [...pending.values()])
      finish(stoppedResult(CODE_RUN_STOP.killed, DEAD_FRAME));
  };
  port.onmessage = (event: MessageEvent<CodeSandboxResult>) => {
    if (event.data?.type !== CODE_SANDBOX_MESSAGE.result) return;
    pending.get(event.data.id)?.({
      ...event.data.result,
      isolation: CODE_ISOLATION.sandboxPage,
    });
  };
  return {
    run(request) {
      if (dead)
        return Promise.resolve(stoppedResult(CODE_RUN_STOP.killed, DEAD_FRAME));
      return new Promise((resolve) => {
        const timer = setTimeout(
          die,
          request.timeoutMs +
            CODE_RUN_LIMITS.watchdogGraceMs +
            CODE_RUN_LIMITS.frameReplyGraceMs,
        );
        pending.set(request.id, (result) => {
          clearTimeout(timer);
          pending.delete(request.id);
          resolve(result);
        });
        port.postMessage({ type: CODE_SANDBOX_MESSAGE.run, request });
      });
    },
    cancel(id) {
      if (!dead) port.postMessage({ type: CODE_SANDBOX_MESSAGE.cancel, id });
    },
  };
}
