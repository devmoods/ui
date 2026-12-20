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
      // A keyboard can shrink and pan the visual viewport without
      // resizing the layout viewport. Bound the popup before measuring it.
      const viewport = window.visualViewport;
      const minTop = (viewport?.offsetTop ?? 0) + margin;
      const minLeft = (viewport?.offsetLeft ?? 0) + margin;
      const height = Math.max(
        0,
        (viewport?.height ?? window.innerHeight) - 2 * margin,
      );
      const width = Math.max(
        0,
        (viewport?.width ?? window.innerWidth) - 2 * margin,
      );
      const below = Math.max(minTop, anchorRect.bottom + margin);
      const above = Math.min(minTop + height, anchorRect.top - margin);
      const spaceBelow = minTop + height - below;
      const spaceAbove = above - minTop;
      popover.style.maxWidth = `${width}px`;
      popover.style.maxHeight = `${Math.max(0, spaceBelow, spaceAbove)}px`;
      const popoverRect = popover.getBoundingClientRect();
      const top =
        spaceBelow < popoverRect.height && spaceAbove > spaceBelow
          ? Math.max(minTop, above - popoverRect.height)
          : below;
      const maxLeft = minLeft + width - popoverRect.width;
      const left = Math.max(minLeft, Math.min(anchorRect.left, maxLeft));

      popover.style.top = `${top}px`;
      popover.style.left = `${left}px`;
    };

    const scheduleUpdate = () => {
      frame ??= requestAnimationFrame(update);
    };

    // Place it before the first paint, so it does not jump.
    update();

    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', scheduleUpdate);
    viewport?.addEventListener('scroll', scheduleUpdate);
    window.addEventListener('resize', scheduleUpdate);
    // Capture, so scrolling inside any container moves it too.
    window.addEventListener('scroll', scheduleUpdate, {
      capture: true,
      passive: true,
    });

    return () => {
      viewport?.removeEventListener('resize', scheduleUpdate);
      viewport?.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('scroll', scheduleUpdate, { capture: true });
      if (frame != null) {
        cancelAnimationFrame(frame);
      }
    };
  }, [open, anchorRef, popoverRef, matchWidth]);
}
