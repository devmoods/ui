import { type RefObject } from 'react';

import { getVisibleArea, watchVisibleArea } from './keyboard';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';

const FITTED = 'data-over-keyboard';
// Room for the focus ring under a field, in px.
const FOCUS_RING = 4;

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

    // Set while it is fitted. The height it has without a keyboard, in a
    // window of this size.
    let own: { height: number; winWidth: number; winHeight: number } | null =
      null;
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

      // Measure again only when the window has another size. Going back to the
      // full height would move what is scrolled to the end.
      const { innerWidth: winWidth, innerHeight: winHeight } = win;
      if (own?.winWidth !== winWidth || own.winHeight !== winHeight) {
        // A turned phone lays out the page again, so show the field again. The
        // bars of the browser only change the height.
        const lastVisible =
          own?.winWidth === winWidth ? visibleHeight : Infinity;
        clear();
        visibleHeight = lastVisible;
        own = {
          height: element.getBoundingClientRect().height,
          winWidth,
          winHeight,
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
        const field = element.querySelector<HTMLElement>(
          ':is(input, textarea, select, [contenteditable]):focus',
        );
        if (field) {
          revealField(field);
        }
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

function revealField(field: HTMLElement) {
  const scroll = () =>
    field.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  scroll();

  // The browser only knows the edge of the scroll area. A sticky bar at the
  // bottom can be over the field there.
  const { left, width, bottom } = field.getBoundingClientRect();
  const bar = getBarOver(field, left + width / 2, bottom - 1);
  if (bar) {
    const { scrollMarginBottom } = field.style;
    const covered = bottom - bar.getBoundingClientRect().top;
    field.style.scrollMarginBottom = `${covered + FOCUS_RING}px`;
    scroll();
    field.style.scrollMarginBottom = scrollMarginBottom;
  }
}

function getBarOver(field: HTMLElement, x: number, y: number) {
  let element = field.ownerDocument.elementFromPoint(x, y);
  while (element && !element.contains(field) && !field.contains(element)) {
    if (/sticky|fixed/.test(getComputedStyle(element).position)) {
      return element;
    }
    element = element.parentElement;
  }
  return null;
}
