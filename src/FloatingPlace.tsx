import styles from './FloatingPlace.module.scss';

import { type ReactNode, useRef } from 'react';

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
      place.style.setProperty(
        '--FloatingPlace-padding',
        getComputedStyle(page).paddingBottom || '0px',
      );
    };
    update();

    // The padding can follow the size of the screen, and the home indicator.
    window.addEventListener('resize', update);
    const sizes =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    sizes?.observe(page, { box: 'border-box' });

    return () => {
      window.removeEventListener('resize', update);
      sizes?.disconnect();
    };
  }, []);

  return (
    <div ref={ref} className={cx(styles.place, styles[side])}>
      {children}
    </div>
  );
}
