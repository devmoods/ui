import { useSyncExternalStore } from 'react';

import { getVisibleArea, watchVisibleArea } from './keyboard';

export interface KeyboardState {
  /** True while the on-screen keyboard is open. */
  open: boolean;
  /** The height of the keyboard in pixels, and 0 when it is closed. */
  height: number;
}

const closed: KeyboardState = { open: false, height: 0 };

// There is only one keyboard, so all components share the last measure.
let current = closed;

function getSnapshot() {
  const area = getVisibleArea(window);
  if (area) {
    const height = area.isKeyboard ? area.covered : 0;
    if (height !== current.height) {
      current = height ? { open: true, height } : closed;
    }
  }
  return current;
}

const subscribe = (onChange: () => void) => watchVisibleArea(window, onChange);

/**
 * Follows the on-screen keyboard, for a layout that hides something while the
 * user types. Closed on the server and during hydration, and it can be closed
 * in a browser that makes the whole window lower instead.
 */
export function useKeyboard(): KeyboardState {
  return useSyncExternalStore(subscribe, getSnapshot, () => closed);
}
