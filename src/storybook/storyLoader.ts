export type StoryModule = Record<string, any>;

export type StoryLoadResult =
  | { ok: true; data: StoryModule }
  | { ok: false; error: unknown };

export type StoryModuleLoader = () => Promise<StoryModule>;

export interface StoryLoader {
  get(
    component: string,
    load: StoryModuleLoader,
    attemptKey: string,
  ): Promise<StoryLoadResult>;
  pruneFailures(activeAttemptKey: string): void;
}

interface ScopedPromise {
  promise: Promise<StoryLoadResult>;
  attempts: Set<string>;
}

/**
 * Caches story module promises for React Suspense (`use`), reusing each
 * settled promise so revisits and remounts never refetch or flash a loader.
 * Failures are scoped to the navigation `attemptKey` so re-renders on a
 * failed page do not retry in a loop, while navigating away and back retries.
 */
export function createStoryLoader(): StoryLoader {
  const resolved = new Map<string, Promise<StoryLoadResult>>();
  const failed = new Map<string, ScopedPromise>();
  const inFlight = new Map<string, ScopedPromise>();

  return {
    get(component, load, attemptKey) {
      const resolvedPromise = resolved.get(component);
      if (resolvedPromise) {
        return resolvedPromise;
      }

      const failedEntry = failed.get(component);
      if (failedEntry?.attempts.has(attemptKey)) {
        return failedEntry.promise;
      }

      const existing = inFlight.get(component);
      if (existing) {
        existing.attempts.add(attemptKey);
        return existing.promise;
      }

      let loadPromise: Promise<StoryModule>;
      try {
        loadPromise = Promise.resolve(load());
      } catch (error) {
        const promise = Promise.resolve<StoryLoadResult>({ ok: false, error });
        failed.set(component, { promise, attempts: new Set([attemptKey]) });
        return promise;
      }

      const attempts = new Set([attemptKey]);
      const promise = loadPromise.then(
        (data): StoryLoadResult => {
          resolved.set(component, promise);
          inFlight.delete(component);
          failed.delete(component);
          return { ok: true, data };
        },
        (error): StoryLoadResult => {
          inFlight.delete(component);
          if (attempts.size > 0) {
            failed.set(component, { promise, attempts });
          }
          return { ok: false, error };
        },
      );
      inFlight.set(component, { promise, attempts });
      return promise;
    },

    pruneFailures(activeAttemptKey) {
      for (const [component, entry] of failed) {
        for (const attemptKey of entry.attempts) {
          if (attemptKey !== activeAttemptKey) {
            entry.attempts.delete(attemptKey);
          }
        }
        if (entry.attempts.size === 0) {
          failed.delete(component);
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
