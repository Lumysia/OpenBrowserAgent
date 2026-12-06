export function dropWatch(base: typeof fetch = (...args) => fetch(...args)) {
  let dropped = false;
  let unreachable = false;
  const watching: typeof fetch = async (input, init) => {
    const signal =
      init?.signal ?? (input instanceof Request ? input.signal : undefined);
    const response = await base(input, init).catch((error: unknown) => {
      if (error instanceof TypeError && !signal?.aborted) unreachable = true;
      throw error;
    });
    if (!response.ok || !response.body) return response;
    return withBodyFailure(response, (error) => {
      if (error instanceof TypeError && !signal?.aborted) dropped = true;
    });
  };
  return {
    fetch: watching,
    dropped: () => dropped,
    unreachable: () => unreachable,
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
