import { useState } from 'react';

import { holdPage } from './holdPage';
import { getVisibleArea, keepPageStill, watchVisibleArea } from './keyboard';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';

// A WebView can pan the visible area up the page as well as shrink it.
// The bottom inset alone would leave the top of a tall sheet off screen.
export function useKeyboardInset(isSheet: boolean, open: boolean) {
  // The portal may mount later, even in another window.
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const [area, setArea] = useState<{
    height: number;
    top: number;
    bottom?: number;
  }>();

  useSafeLayoutEffect(() => {
    if (!isSheet || !open || !panel) {
      return;
    }
    const win = panel.ownerDocument.defaultView;
    if (!win) {
      return;
    }

    let releasePage: (() => void) | null = null;

    const update = () => {
      // Null without a visual viewport, and with pinch zoom, which also
      // shrinks it. Leave the sheet in place then, so the user can pan around
      // the zoomed page.
      const visible = getVisibleArea(win);
      if (!visible) {
        setArea(undefined);
        return;
      }

      const { height, top, windowHeight, covered } = visible;
      if (covered > 0) {
        releasePage ??= holdPage(panel);
      } else {
        releasePage?.();
        releasePage = null;
      }

      // Some hosts shrink both viewports. The sheet still needs the
      // compact layout, but CSS already puts it at the right bottom edge.
      // With a keyboard it is 0 then, as the home indicator is behind it.
      const bottom =
        covered > 0 || Math.round(height) < windowHeight
          ? Math.max(0, windowHeight - height - top)
          : undefined;
      // A panel at the top, like CommandPalette, moves down with the
      // visible area when the keyboard pans it down the page.
      setArea((prev) =>
        prev?.height === height && prev.top === top && prev.bottom === bottom
          ? prev
          : { height, top, bottom },
      );
    };
    update();
    // Stops on close, and keeps the last layout through the slide out. The
    // next open measures again before paint.
    const stop = watchVisibleArea(win, update);
    const letPageMove = keepPageStill(panel);
    return () => {
      stop();
      letPageMove();
      releasePage?.();
    };
  }, [isSheet, open, panel]);

  return {
    ref: isSheet ? setPanel : undefined,
    bottom: isSheet ? area?.bottom : undefined,
    compact: isSheet && area != null && area.height < 320,
    style:
      isSheet && area
        ? {
            '--sheet-height': `${area.height}px`,
            '--sheet-top': `${area.top}px`,
            ...(area.bottom != null && {
              '--sheet-inset': `${area.bottom}px`,
              // The home indicator is below the keyboard.
              '--sheet-safe-area': '0px',
            }),
          }
        : undefined,
  };
}
