import { type KeyboardEvent as ReactKeyboardEvent } from 'react';

import { isComposingKey } from './isComposingKey';
import { closestComposed } from './usePortalRoot';

// A hovered chart may not have focus. Let the focused control in its
// dialog handle Escape first, and leave nested popups alone.
const scope =
  'dialog, [popover], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

// Modal and Popover handle Escape in React, before it reaches the document.
type Escape = KeyboardEvent | ReactKeyboardEvent;
const hovered = new WeakMap<Element, (event: Escape) => void>();

export function handleHoverEscape(event: ReactKeyboardEvent<HTMLElement>) {
  hovered.get(event.currentTarget)?.(event);
}

export function listenForHoverEscape(chart: HTMLElement, hide: () => void) {
  const dialog = closestComposed(chart, scope);

  const onKeyDown = (event: Escape) => {
    const native = 'nativeEvent' in event ? event.nativeEvent : event;
    if (
      event.key !== 'Escape' ||
      native.defaultPrevented ||
      isComposingKey(native)
    ) {
      return;
    }
    const owner = native
      .composedPath()
      .find((node) => (node as Element).matches?.(scope));
    if ((owner ?? null) !== dialog) {
      return;
    }
    event.preventDefault();
    hide();
  };

  if (dialog?.hasAttribute('data-dmk-hover-escape')) {
    hovered.set(dialog, onKeyDown);
    return () => {
      if (hovered.get(dialog) === onKeyDown) {
        hovered.delete(dialog);
      }
    };
  }

  const doc = chart.ownerDocument;
  doc.addEventListener('keydown', onKeyDown);
  return () => doc.removeEventListener('keydown', onKeyDown);
}
