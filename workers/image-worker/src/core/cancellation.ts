import { AsyncLocalStorage } from "node:async_hooks";

import { DomainError } from "./errors";

const activeSignal = new AsyncLocalStorage<AbortSignal>();

/** Runs work whose next throwIfCancelled() rejects once the signal aborts. */
export function runCancellable<T>(signal: AbortSignal, work: () => T): T {
  return activeSignal.run(signal, work);
}

/**
 * Stops a job nobody is waiting for before it starts its next expensive step.
 *
 * The worker frees a job's slot when the job settles, so only call this where no
 * sibling native work can still be running: throwing out of one branch of a
 * Promise.all would free the slot while the other branches keep using memory.
 */
export function throwIfCancelled(): void {
  if (!activeSignal.getStore()?.aborted) return;
  throw new DomainError(
    "EXECUTION_TIMEOUT",
    "Image processing stopped because its request is no longer active.",
    504,
    { retryable: true },
  );
}
