import { type RefObject } from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

// How often to see if it has gone away, in ms.
const AWAY_CHECK = 100;

/**
 * For a bar that CSS hides while a text field has focus (see _typing.scss),
 * but only after it has moved away. Tab must not reach it before that. Only the
 * CSS knows which fields count, so it sets `--dmk-isAway: 1`.
 */
export function useInertWhileAway(ref: RefObject<HTMLElement | null>) {
  useSafeLayoutEffect(() => {
    const element = ref.current!;
    const root = element.getRootNode();
    let timer: ReturnType<typeof setInterval> | undefined;

    const update = () => {
      const style = getComputedStyle(element);
      const isLeaving =
        style.getPropertyValue('--dmk-isAway').trim() === '1' &&
        style.visibility !== 'hidden';

      element.inert = isLeaving;
      clearInterval(timer);
      if (isLeaving) {
        // There is no event when a field with focus is removed.
        timer = setInterval(update, AWAY_CHECK);
      }
    };
    root.addEventListener('focusin', update);
    root.addEventListener('focusout', update);

    return () => {
      root.removeEventListener('focusin', update);
      root.removeEventListener('focusout', update);
      clearInterval(timer);
      element.inert = false;
    };
  }, [ref]);
}
