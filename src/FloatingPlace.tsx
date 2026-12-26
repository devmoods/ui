import styles from './FloatingPlace.module.scss';

import { type ReactNode, useRef } from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { cx } from './utils';

// A bit longer than it takes to fade away. Then CSS has hidden it.
const FADE_TIME = 400;

// The same as in the CSS. What lies over a page and has focus of its own.
const LAYER =
  'dialog, [popover], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

/**
 * Where FloatingBar and FloatingButton are: at the bottom of the page, over
 * the content.
 */
export function FloatingPlace({
  side,
  children,
}: {
  side: 'start' | 'end';
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // A sticky element can not leave the content box of its parent, so the
  // padding of the page would lift the bar when the page is scrolled to the
  // end. CSS can not read the padding of a parent.
  useSafeLayoutEffect(() => {
    const place = ref.current!;
    const page = place.parentElement;
    if (!page) {
      return;
    }

    const update = () => {
      const { overflowY, paddingBottom } = getComputedStyle(page);
      const padding = paddingBottom || '0px';
      // The browser keeps sticky elements out of the padding of what scrolls.
      // With `overflow` on the body, it is the window that scrolls.
      const isScroller =
        /auto|scroll|hidden/.test(overflowY) &&
        page !== page.ownerDocument.body;

      place.style.setProperty('--FloatingPlace-padding', padding);
      place.style.setProperty(
        '--FloatingPlace-scrollPadding',
        isScroller ? padding : '0px',
      );
    };
    update();

    // The padding can follow the size of the screen, and the home indicator.
    window.addEventListener('resize', update);
    // Other padding changes one of the two boxes: the outer one when the
    // content decides the height, and the inner one when the height is fixed.
    let frame = 0;
    const boxes =
      // jsdom has none, in the tests of an app.
      typeof ResizeObserver === 'undefined'
        ? []
        : (['border-box', 'content-box'] as const);
    const observers = boxes.map((box) => {
      const observer = new ResizeObserver(() => {
        // In the next frame, as it can change the size of the page again.
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(update);
      });
      observer.observe(page, { box });
      return observer;
    });

    return () => {
      window.removeEventListener('resize', update);
      cancelAnimationFrame(frame);
      observers.forEach((observer) => observer.disconnect());
    };
  }, []);

  // CSS hides it while a text field has focus, but only after it has faded.
  // Tab must not reach it before that.
  useSafeLayoutEffect(() => {
    const place = ref.current!;
    const page =
      place.closest(`[data-dmk-navigation-view], ${LAYER}`) ??
      place.getRootNode();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const allowFocus = () => {
      clearTimeout(timer);
      place.inert = false;
    };
    const onFocusIn = ({ target }: Event) => {
      const field = target as Element;
      // The same fields as in the CSS.
      if (
        !field.matches(':read-write') ||
        place.contains(field) ||
        field.closest(LAYER) !== place.closest(LAYER)
      ) {
        return;
      }

      clearTimeout(timer);
      place.inert = true;
      // Not until the field loses focus, as there is no event when a field
      // with focus is removed.
      timer = setTimeout(allowFocus, FADE_TIME);
    };
    page.addEventListener('focusin', onFocusIn);
    page.addEventListener('focusout', allowFocus);

    return () => {
      page.removeEventListener('focusin', onFocusIn);
      page.removeEventListener('focusout', allowFocus);
      allowFocus();
    };
  }, []);

  return (
    <div ref={ref} className={cx(styles.place, styles[side])}>
      <div className={styles.inner}>{children}</div>
    </div>
  );
}
