import { act } from '@testing-library/react';
import { onTestFinished } from 'vitest';

// jsdom has no CloseWatcher. A platform close request can close every
// watcher created without a separate user gesture, newest first.
export function mockBack() {
  const active = new Set<Watcher>();

  class Watcher extends EventTarget {
    constructor() {
      super();
      active.add(this);
    }

    destroy() {
      active.delete(this);
    }
  }

  vi.stubGlobal('CloseWatcher', Watcher);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });

  return {
    active,
    press() {
      act(() => {
        for (const watcher of [...active].reverse()) {
          if (active.delete(watcher)) {
            watcher.dispatchEvent(new Event('close'));
          }
        }
      });
    },
  };
}
