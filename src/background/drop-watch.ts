import { QUOTA_STATUSES } from "../shared/quota-error";

const ERROR_BODY_LIMIT = 16384;
const ERROR_BODY_WAIT_MS = 1500;

async function readErrorBody(response: Response): Promise<unknown> {
  try {
    const reader = response.body?.getReader();
    if (!reader) return undefined;
    const decoder = new TextDecoder();
    let text = "";
    while (text.length < ERROR_BODY_LIMIT) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
    void reader.cancel().catch(() => undefined);
    return text.length > ERROR_BODY_LIMIT ? undefined : JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function dropWatch(base: typeof fetch = (...args) => fetch(...args)) {
  let dropped = false;
  let unreachable = false;
  let errorBody: Promise<unknown> | undefined;
  const watching: typeof fetch = async (input, init) => {
    const signal =
      init?.signal ?? (input instanceof Request ? input.signal : undefined);
    const response = await base(input, init).catch((error: unknown) => {
      errorBody = undefined;
      if (error instanceof TypeError && !signal?.aborted) unreachable = true;
      throw error;
    });
    unreachable = false;
    errorBody = QUOTA_STATUSES.includes(response.status)
      ? readErrorBody(response.clone())
      : undefined;
    if (!response.ok || !response.body) return response;
    return withBodyFailure(response, (error) => {
      if (error instanceof TypeError && !signal?.aborted) dropped = true;
    });
  };
  return {
    fetch: watching,
    dropped: () => dropped,
    unreachable: () => unreachable,
    errorBody: async () => {
      if (!errorBody) return undefined;
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        return await Promise.race([
          errorBody,
          new Promise<undefined>((resolve) => {
            timer = setTimeout(resolve, ERROR_BODY_WAIT_MS, undefined);
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

function withBodyFailure(
  response: Response,
  onFailure: (error: unknown) => void,
) {
  const reader = response.body!.getReader();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) controller.close();
        else controller.enqueue(value);
      } catch (error) {
        onFailure(error);
        controller.error(error);
      }
    },
    cancel: (reason) => reader.cancel(reason),
  });
  const watched = new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
  Object.defineProperty(watched, "url", { value: response.url });
  return watched;
}
