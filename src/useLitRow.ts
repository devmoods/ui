import { use, useCallback, useRef } from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { ViewActiveContext } from './viewActiveContext';

const LIT = 'data-lit';

/**
 * Keeps the row that opened a page lit while the page covers the list, and
 * lets it fade when the user comes back, as in iOS. Returns a ref for the
 * list. Only the list follows the view, so a long list does not render
 * again, and the row is marked in the DOM.
 */
export function useLitRow(enabled: boolean) {
  const active = use(ViewActiveContext);
  const isInView = active !== null;
  const pressed = useRef<Element | null>(null);
  const lit = useRef<Element | null>(null);

  // Bound to the list itself, which can be another element after a render.
  const attach = useCallback(
    (element: HTMLElement | null) => {
      if (!enabled || !isInView || !element) {
        return;
      }
      const doc = element.ownerDocument;
      const listeners = new AbortController();
      const options = { capture: true, signal: listeners.signal };
      // What the user does after the click can open a page too, from another
      // place. A page that loads first can come a while after the click.
      const forget = () => {
        pressed.current = null;
      };

      element.addEventListener(
        'click',
        (event) => {
          pressed.current = pressedRow(event.target as Element, element);
        },
        { signal: listeners.signal },
      );
      doc.addEventListener('pointerdown', forget, options);
      doc.addEventListener('keydown', forget, options);

      return () => {
        listeners.abort();
        pressed.current = null;
      };
    },
    [enabled, isInView],
  );

  // Turned off, for example by a new theme, or gone.
  useSafeLayoutEffect(
    () => () => {
      lit.current?.removeAttribute(LIT);
      lit.current = null;
    },
    [enabled],
  );

  useSafeLayoutEffect(() => {
    if (!enabled) {
      return;
    }
    if (active === false) {
      const row = pressed.current;
      pressed.current = null;
      if (row) {
        lit.current?.removeAttribute(LIT);
        lit.current = row;
        row.setAttribute(LIT, '');
      }
      return;
    }

    const row = lit.current;
    if (!row) {
      return;
    }
    row.setAttribute(LIT, 'fading');
    const done = () => {
      // Not when it was opened again while it faded.
      if (row.getAttribute(LIT) === 'fading') {
        row.removeAttribute(LIT);
      }
      if (lit.current === row && !row.hasAttribute(LIT)) {
        lit.current = null;
      }
    };
    const fade = row
      .getAnimations?.()
      .find((animation) => 'animationName' in animation);
    if (fade) {
      void fade.finished.then(done, done);
    } else {
      done();
    }
  }, [active, enabled]);

  return attach;
}

// The row whose own link or button was clicked, not another button in it.
function pressedRow(target: Element, list: Element) {
  const control = target.closest('a, button, [data-link-overlay]');
  const row = target.closest('[data-link-overlay-holder]');
  if (
    !control ||
    !row ||
    // A list or a card in a row takes care of its own.
    row.closest('[data-list-group]') !== list ||
    !(control === row || control.matches('[data-link-overlay]'))
  ) {
    return null;
  }
  return row;
}
