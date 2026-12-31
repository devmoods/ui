import { act } from '@testing-library/react';
import { onTestFinished } from 'vitest';

/**
 * For tests: the promises that reject with nobody to catch it, as the error
 * reports of an app see them. Vitest fails the run for these, but not for the
 * test that calls this. Gives a function that waits for them and returns what
 * they were rejected with.
 */
export function watchRejections() {
  const reasons: unknown[] = [];
  const onRejection = (reason: unknown) => {
    reasons.push(reason);
  };
  const listeners = process.listeners('unhandledRejection');
  process.removeAllListeners('unhandledRejection');
  process.on('unhandledRejection', onRejection);

  onTestFinished(() => {
    process.off('unhandledRejection', onRejection);
    listeners.forEach((listener) => process.on('unhandledRejection', listener));
  });

  return async () => {
    // Node tells about them when all microtasks are done.
    await act(() => new Promise<void>((resolve) => setTimeout(resolve)));
    return reasons;
  };
}
