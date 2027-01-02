import styles from './FloatingPlace.module.scss';

import { type ReactNode, useRef } from 'react';

import { useInertWhileAway } from './useInertWhileAway';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { cx } from './utils';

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
    const updateSoon = () => {
      // In the next frame, as it can change the size of the page again.
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const boxes =
      // jsdom has none, in the tests of an app.
      typeof ResizeObserver === 'undefined'
        ? []
        : (['border-box', 'content-box'] as const);
    const observers = boxes.map((box) => {
      const observer = new ResizeObserver(updateSoon);
      observer.observe(page, { box });
      return observer;
    });
    // Neither changes when padding moves from the top to the bottom.
    const attributes = new MutationObserver(updateSoon);
    attributes.observe(page, { attributeFilter: ['class', 'style'] });

    return () => {
      window.removeEventListener('resize', update);
      cancelAnimationFrame(frame);
      observers.forEach((observer) => observer.disconnect());
      attributes.disconnect();
    };
  }, []);

  useInertWhileAway(ref);

  return (
    // `data-dmk-floating` is read by MobileTabBar.
    <div
      ref={ref}
      className={cx(styles.place, styles[side])}
      data-dmk-floating=""
    >
      <div className={styles.inner}>{children}</div>
    </div>
  );
}
