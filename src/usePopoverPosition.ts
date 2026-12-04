import { type RefObject } from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

const margin = 4;

/**
 * Keeps a `position: fixed` popover next to its anchor while `open`. It
 * opens below the anchor, or above when there is more room there, and stays
 * inside the window.
 *
 * The position is written straight to the element, at most once per frame,
 * so scrolling and resizing do not render the component again.
 */
export function usePopoverPosition(
  open: boolean,
  anchorRef: RefObject<HTMLElement | null>,
  popoverRef: RefObject<HTMLElement | null>,
  { matchWidth = false }: { matchWidth?: boolean } = {},
) {
  useSafeLayoutEffect(() => {
    if (!open) {
      return;
    }

    let frame: number | null = null;

    const update = () => {
      frame = null;
      const anchor = anchorRef.current;
      const popover = popoverRef.current;
      // A frame can come after the popover was removed.
      if (!anchor || !popover) {
        return;
      }

      const anchorRect = anchor.getBoundingClientRect();
      if (matchWidth) {
        popover.style.width = `${anchorRect.width}px`;
      }
      const popoverRect = popover.getBoundingClientRect();

      let top = anchorRect.bottom + margin;
      const spaceBelow = window.innerHeight - anchorRect.bottom - margin;
      const spaceAbove = anchorRect.top - margin;
      if (spaceBelow < popoverRect.height && spaceAbove > spaceBelow) {
        top = Math.max(margin, anchorRect.top - margin - popoverRect.height);
      }

      const maxLeft = window.innerWidth - popoverRect.width - margin;
      const left = Math.max(margin, Math.min(anchorRect.left, maxLeft));

      popover.style.top = `${top}px`;
      popover.style.left = `${left}px`;
    };

    const scheduleUpdate = () => {
      frame ??= requestAnimationFrame(update);
    };

    // Place it before the first paint, so it does not jump.
    update();

    window.addEventListener('resize', scheduleUpdate);
    // Capture, so scrolling inside any container moves it too.
    window.addEventListener('scroll', scheduleUpdate, {
      capture: true,
      passive: true,
    });

    return () => {
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('scroll', scheduleUpdate, { capture: true });
      if (frame != null) {
        cancelAnimationFrame(frame);
      }
    };
  }, [open, anchorRef, popoverRef, matchWidth]);
}
