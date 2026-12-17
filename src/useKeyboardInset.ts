import { useState } from 'react';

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
    if (!win?.visualViewport) {
      setArea(undefined);
      return;
    }
    const viewport = win.visualViewport;

    const update = () => {
      const { height, offsetTop, scale } = viewport;
      // Pinch zoom also shrinks the visual viewport. Leave the sheet in
      // place so the user can pan around the zoomed page.
      if (scale !== 1 || height <= 0) {
        setArea(undefined);
        return;
      }
      // Some hosts shrink both viewports. The sheet still needs the
      // compact layout, but CSS already puts it at the right bottom edge.
      const bottom =
        Math.round(height) < win.innerHeight
          ? Math.max(0, win.innerHeight - height - offsetTop)
          : undefined;
      // A panel at the top, like CommandPalette, moves down with the
      // visible area when the keyboard pans it down the page.
      const top = Math.max(0, offsetTop);
      setArea((prev) =>
        prev?.height === height && prev.top === top && prev.bottom === bottom
          ? prev
          : { height, top, bottom },
      );
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    win.addEventListener('resize', update);
    return () => {
      // Freeze the last layout through the slide out. The next open
      // measures again before paint.
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      win.removeEventListener('resize', update);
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
