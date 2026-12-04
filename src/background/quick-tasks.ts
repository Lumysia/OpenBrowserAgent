import { QUICK_TASK_CONCURRENCY } from "../shared/config";
import { isLocalEndpoint } from "../shared/provider-consent";
import { providerType } from "../shared/providers";
import { baseUrlKey } from "../shared/provider-urls";
import { QUICK_TASK_REASONING } from "../shared/reasoning";
import {
  requestText,
  type ProviderModel,
  type TextRequestOptions,
} from "./pi-provider";

export const QUICK_TASK_PRIORITY = {
  interactive: "interactive",
  background: "background",
} as const;

type QuickTaskPriority =
  (typeof QUICK_TASK_PRIORITY)[keyof typeof QUICK_TASK_PRIORITY];

export function quickTaskConcurrency(
  model: Pick<ProviderModel, "provider" | "baseUrl">,
) {
  if (isLocalEndpoint(model.baseUrl)) return 1;
  return (
    providerType(model.provider).quickTaskConcurrency ?? QUICK_TASK_CONCURRENCY
  );
}

type Queue = { active: number; waiting: Array<() => void> };

const queues = new Map<string, Queue>();

export async function withQuickTaskTurn<T>(
  model: Pick<ProviderModel, "provider" | "baseUrl">,
  priority: QuickTaskPriority,
  signal: AbortSignal | undefined,
  run: () => Promise<T>,
): Promise<T> {
  const key = baseUrlKey(model.baseUrl);
  let queue = queues.get(key);
  if (!queue) queues.set(key, (queue = { active: 0, waiting: [] }));
  const limit = quickTaskConcurrency(model);
  if (
    priority === QUICK_TASK_PRIORITY.background &&
    (queue.active >= limit || queue.waiting.length)
  )
    await waitForTurn(queue, signal);
  else queue.active++;
  try {
    return await run();
  } finally {
    queue.active--;
    while (queue.waiting.length && queue.active < limit)
      queue.waiting.shift()!();
    if (!queue.active && !queue.waiting.length) queues.delete(key);
  }
}

function waitForTurn(queue: Queue, signal: AbortSignal | undefined) {
  signal?.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const start = () => {
      signal?.removeEventListener("abort", abort);
      queue.active++;
      resolve();
    };
    const abort = () => {
      queue.waiting.splice(queue.waiting.indexOf(start), 1);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", abort, { once: true });
    queue.waiting.push(start);
  });
}

export function requestQuickText(
  model: ProviderModel,
  request: { system?: string; prompt: string },
  priority: QuickTaskPriority,
  options: Omit<TextRequestOptions, "reasoning"> = {},
) {
  return withQuickTaskTurn(model, priority, options.signal, () =>
    requestText(model, request, {
      ...options,
      reasoning: QUICK_TASK_REASONING,
    }),
  );
}
