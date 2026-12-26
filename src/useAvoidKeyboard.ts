import { type RefObject } from 'react';

import { getVisibleArea, watchVisibleArea } from './keyboard';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';

const FITTED = 'data-over-keyboard';

/**
 * Keeps the stack inside the part of the window over the on-screen keyboard,
 * also when the browser has moved the page. Only sets an attribute and CSS
 * variables, for MobileNavigationStack.module.scss, so the app's own height
 * comes back when the keyboard closes.
 */
export function useAvoidKeyboard(
  ref: RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  useSafeLayoutEffect(() => {
    const element = ref.current;
    const win = element?.ownerDocument.defaultView;
    if (!enabled || !element || !win) {
      return;
    }

    // Set while it is fitted. `own` is the height it has without a keyboard,
    // in a window of this size.
    let own: { height: number; window: string } | null = null;
    let shift = 0;
    let visibleHeight = Infinity;

    const clear = () => {
      element.removeAttribute(FITTED);
      element.style.removeProperty('--stack-height');
      element.style.removeProperty('--stack-shift');
      own = null;
      shift = 0;
      visibleHeight = Infinity;
    };

    const fit = () => {
      const area = getVisibleArea(win);
      if (!area) {
        return;
      }
      if (!area.covered) {
        clear();
        return;
      }

      // Measure again only when the phone was turned. Going back to the full
      // height would move what is scrolled to the end.
      const windowSize = `${win.innerWidth}x${win.innerHeight}`;
      if (own?.window !== windowSize) {
        clear();
        own = {
          height: element.getBoundingClientRect().height,
          window: windowSize,
        };
      }

      const ownTop = element.getBoundingClientRect().top - shift;
      const top = Math.max(ownTop, area.top);
      const bottom = Math.min(ownTop + own.height, area.top + area.height);
      const height = bottom - top;
      // Not shown, or all of it is under the keyboard.
      if (height <= 0) {
        clear();
        return;
      }

      const keyboardGrows = area.height < visibleHeight;
      shift = top - ownTop;
      visibleHeight = area.height;
      element.style.setProperty('--stack-height', `${height}px`);
      element.style.setProperty('--stack-shift', `${shift}px`);
      element.setAttribute(FITTED, '');

      // The browser scrolled to the field before the stack got lower. Not when
      // the page is only moved, as the user can have scrolled away from it.
      if (keyboardGrows) {
        element
          .querySelector(
            ':is(input, textarea, select, [contenteditable]):focus',
          )
          ?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    };

    fit();
    const stop = watchVisibleArea(win, fit);
    return () => {
      stop();
      clear();
    };
  }, [ref, enabled]);
}
