import { getBrowserApi } from "../shared/browser-api";
import { recordOf } from "../shared/values";

export class NativeHostUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NativeHostUnavailableError";
  }
}

export function requestNativeHost<T>(options: {
  hostName: string;
  message: Record<string, unknown>;
  reply(message: Record<string, unknown>): T | undefined;
  timeoutMs: number;
  timeoutError: () => Error;
  signal?: AbortSignal;
}) {
  const runtime = getBrowserApi().runtime;
  if (!runtime.connectNative)
    return Promise.reject(
      new NativeHostUnavailableError("Native messaging is unavailable."),
    );
  const port = runtime.connectNative(options.hostName);
  return new Promise<T>((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", abort);
      port.onMessage.removeListener(receive);
      port.onDisconnect.removeListener(disconnect);
      port.disconnect();
    };
    const fail = (error: unknown) => {
      cleanup();
      reject(error);
    };
    const abort = () => fail(options.signal?.reason);
    const disconnect = () =>
      fail(
        new NativeHostUnavailableError(
          runtime.lastError?.message || "Disconnected.",
        ),
      );
    const receive = (value: unknown) => {
      let result: T | undefined;
      try {
        result = options.reply(recordOf(value));
      } catch (error) {
        fail(error);
        return;
      }
      if (result === undefined) return;
      cleanup();
      resolve(result);
    };
    const timer = setTimeout(
      () => fail(options.timeoutError()),
      options.timeoutMs,
    );
    port.onMessage.addListener(receive);
    port.onDisconnect.addListener(disconnect);
    options.signal?.addEventListener("abort", abort, { once: true });
    try {
      port.postMessage(options.message);
    } catch (error) {
      fail(error);
    }
  });
}
