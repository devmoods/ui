import { type RefObject, useCallback, useRef, useState } from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

// About a line. This close to the end counts as at the end.
const NEAR_END = 40;
// How long what the user unfolds may take to open, with its animation.
const UNFOLD_TIME = 500;

export interface UseStickToEndOptions {
  /**
   * How `scrollToEnd` moves. `'smooth'` is still instant for a user who asked
   * for reduced motion. Use `'instant'` for E Ink. Default: `'smooth'`.
   */
  behavior?: 'smooth' | 'instant';
}

export interface UseStickToEndResult {
  /** `false` while the user reads further up. Show a "Latest" button then. */
  atEnd: boolean;
  /** Goes to the end, and follows new content again. */
  scrollToEnd: () => void;
}

const distanceToEnd = (area: HTMLElement) =>
  area.scrollHeight - area.scrollTop - area.clientHeight;

const idsOf = (event: TouchEvent) =>
  Array.from(event.changedTouches, (touch) => touch.identifier);

/**
 * Keeps a scroll area at its end while content comes in, like a chat, a
 * terminal or a log, until the user scrolls up. `ref` is the element that
 * scrolls. It also follows when a picture in it loads and when the area
 * changes size, like when the keyboard opens.
 *
 * ```tsx
 * const log = useRef<HTMLDivElement>(null);
 * const { atEnd, scrollToEnd } = useStickToEnd(log);
 * ```
 */
export function useStickToEnd(
  ref: RefObject<HTMLElement | null>,
  { behavior = 'smooth' }: UseStickToEndOptions = {},
): UseStickToEndResult {
  const [area, setArea] = useState<HTMLElement | null>(null);
  const [atEnd, setAtEnd] = useState(true);
  // Follows new content. Not the same as `atEnd`: a user who has started to
  // scroll up is still near the end, and must not be pulled back.
  const following = useRef(true);

  // The area can come later than the hook, or be replaced. A new one starts
  // at its end.
  useSafeLayoutEffect(() => {
    if (ref.current !== area) {
      following.current = true;
      setAtEnd(true);
      setArea(ref.current);
    }
  });

  useSafeLayoutEffect(() => {
    if (!area) {
      return;
    }

    const fingers = new Set<number>();
    let lastTop = area.scrollTop;
    let unfolding: ReturnType<typeof setTimeout> | undefined;

    const report = () =>
      setAtEnd(following.current || distanceToEnd(area) < NEAR_END);

    // Setting `scrollTop` under a finger would stop its scroll.
    const update = () => {
      if (following.current && fingers.size === 0 && unfolding === undefined) {
        area.scrollTop = area.scrollHeight;
        lastTop = area.scrollTop;
      }
      report();
    };

    // Goes by the direction, and not only by the distance: the content can
    // have grown since the browser scrolled, and then we are not at the end
    // even if the user did nothing. When the content shrinks the browser
    // moves up too, but then to the end.
    const onScroll = () => {
      const distance = distanceToEnd(area);
      const movedUp = area.scrollTop < lastTop;
      lastTop = area.scrollTop;

      if (distance <= 1 || (!movedUp && distance < NEAR_END)) {
        following.current = true;
      } else if (movedUp && (distance >= NEAR_END || fingers.size === 0)) {
        following.current = false;
      }
      report();
    };

    // The end of a touch goes to the element it started on, also when that
    // has been taken out of the page, like a line in a terminal. So listen
    // there, and not on the area.
    const onTouchStart = (event: TouchEvent) => {
      const target = event.target!;
      const touches = idsOf(event);
      touches.forEach((id) => fingers.add(id));

      const onTouchEnd = (end: Event) => {
        idsOf(end as TouchEvent).forEach((id) => fingers.delete(id));
        if (touches.some((id) => fingers.has(id))) {
          return;
        }
        target.removeEventListener('touchend', onTouchEnd);
        target.removeEventListener('touchcancel', onTouchEnd);
        update();
      };
      target.addEventListener('touchend', onTouchEnd);
      target.addEventListener('touchcancel', onTouchEnd);
    };

    // What the user unfolds stays where it is, and the end moves away.
    const onClick = (event: MouseEvent) => {
      const { target } = event;
      if (
        !(target instanceof Element) ||
        !target.closest('summary, [aria-expanded]')
      ) {
        return;
      }
      clearTimeout(unfolding);
      unfolding = setTimeout(() => {
        unfolding = undefined;
        following.current &&= distanceToEnd(area) < NEAR_END;
        report();
      }, UNFOLD_TIME);
    };

    area.addEventListener('scroll', onScroll, { passive: true });
    area.addEventListener('touchstart', onTouchStart, { passive: true });
    area.addEventListener('click', onClick, true);

    // The area, for the keyboard, and what is in it, for pictures and
    // animations. Text right in the area has no size to observe.
    const sizes =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    sizes?.observe(area);
    for (const child of area.children) {
      sizes?.observe(child);
    }

    const content = new MutationObserver((records) => {
      for (const { target, addedNodes, removedNodes } of records) {
        if (target !== area) {
          continue;
        }
        for (const node of removedNodes) {
          if (node instanceof Element) {
            sizes?.unobserve(node);
          }
        }
        for (const node of addedNodes) {
          // Moved, so removed too, and maybe gone again.
          if (node instanceof Element && node.parentNode === area) {
            sizes?.observe(node);
          }
        }
      }
      update();
    });
    content.observe(area, {
      childList: true,
      characterData: true,
      subtree: true,
    });

    update();

    return () => {
      clearTimeout(unfolding);
      sizes?.disconnect();
      content.disconnect();
      area.removeEventListener('scroll', onScroll);
      area.removeEventListener('touchstart', onTouchStart);
      area.removeEventListener('click', onClick, true);
    };
  }, [area]);

  const scrollToEnd = useCallback(() => {
    if (!area) {
      return;
    }

    following.current = true;
    setAtEnd(true);
    const instant =
      behavior === 'instant' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    area.scrollTo({
      top: area.scrollHeight,
      behavior: instant ? 'instant' : 'smooth',
    });
  }, [area, behavior]);

  return { atEnd, scrollToEnd };
}
