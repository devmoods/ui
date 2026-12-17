export type StoryModule = Record<string, any>;

export type StoryLoadResult =
  | { ok: true; data: StoryModule }
  | { ok: false; error: unknown };

export type StoryModuleLoader = () => Promise<StoryModule>;

export interface StoryLoader {
  get(load: StoryModuleLoader, attemptKey: string): Promise<StoryLoadResult>;
  peek(
    load: StoryModuleLoader,
    attemptKey: string,
  ): StoryLoadResult | undefined;
  pruneFailures(activeAttemptKey: string): void;
}

interface SettledEntry {
  promise: Promise<StoryLoadResult>;
  result: StoryLoadResult;
}

interface InFlightEntry {
  promise: Promise<StoryLoadResult>;
  attempts: Set<string>;
}

interface FailedEntry extends SettledEntry {
  attempts: Set<string>;
}

/**
 * Caches story module promises keyed by their `load` function so revisits and
 * remounts reuse each settled promise without refetching, while Vite Fast
 * Refresh replacing a `load` function naturally bypasses stale entries.
 * Failures are scoped to the navigation `attemptKey` so re-renders on a
 * failed page do not retry in a loop, while navigating away and back retries.
 */
export function createStoryLoader(): StoryLoader {
  const resolved = new WeakMap<StoryModuleLoader, SettledEntry>();
  const failed = new Map<StoryModuleLoader, FailedEntry>();
  const inFlight = new Map<StoryModuleLoader, InFlightEntry>();

  return {
    peek(load, attemptKey) {
      const resolvedEntry = resolved.get(load);
      if (resolvedEntry) {
        return resolvedEntry.result;
      }
      const failedEntry = failed.get(load);
      if (failedEntry?.attempts.has(attemptKey)) {
        return failedEntry.result;
      }
      return undefined;
    },

    get(load, attemptKey) {
      const resolvedEntry = resolved.get(load);
      if (resolvedEntry) {
        return resolvedEntry.promise;
      }

      const failedEntry = failed.get(load);
      if (failedEntry?.attempts.has(attemptKey)) {
        return failedEntry.promise;
      }

      const existing = inFlight.get(load);
      if (existing) {
        existing.attempts.add(attemptKey);
        return existing.promise;
      }

      let loadPromise: Promise<StoryModule>;
      try {
        loadPromise = Promise.resolve(load());
      } catch (error) {
        const result: StoryLoadResult = { ok: false, error };
        const promise = Promise.resolve(result);
        failed.set(load, { promise, result, attempts: new Set([attemptKey]) });
        return promise;
      }

      const attempts = new Set([attemptKey]);
      const promise = loadPromise.then(
        (data): StoryLoadResult => {
          const result: StoryLoadResult = { ok: true, data };
          resolved.set(load, { promise, result });
          inFlight.delete(load);
          failed.delete(load);
          return result;
        },
        (error): StoryLoadResult => {
          const result: StoryLoadResult = { ok: false, error };
          inFlight.delete(load);
          if (attempts.size > 0) {
            failed.set(load, { promise, result, attempts });
          }
          return result;
        },
      );
      inFlight.set(load, { promise, attempts });
      return promise;
    },

    pruneFailures(activeAttemptKey) {
      for (const [load, entry] of failed) {
        for (const attemptKey of entry.attempts) {
          if (attemptKey !== activeAttemptKey) {
            entry.attempts.delete(attemptKey);
          }
        }
        if (entry.attempts.size === 0) {
          failed.delete(load);
        }
      }
      for (const entry of inFlight.values()) {
        for (const attemptKey of entry.attempts) {
          if (attemptKey !== activeAttemptKey) {
            entry.attempts.delete(attemptKey);
          }
        }
      }
    },
  };
}
