import { type ComponentProps, useEffect, useRef } from 'react';

import { dimSafariBars, getPopup } from './safariBars';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useForkedRef } from './utils';

export interface BackdropProps extends ComponentProps<'div'> {
  /** Whether the popup is open. The backdrop can still fade out after. */
  isOpen: boolean;
}

/**
 * The element for the `backdrop` prop of an Ariakit dialog that dims the
 * page. In Safari on iOS it also dims the area behind the notch.
 */
export function Backdrop({ isOpen, ref, ...props }: BackdropProps) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const forkedRef = useForkedRef(backdropRef, ref);

  // A layout effect of a child of the dialog, so it runs before Ariakit
  // makes the page inert.
  useSafeLayoutEffect(
    () => (isOpen ? dimSafariBars(backdropRef.current!) : undefined),
    [isOpen],
  );

  // Ariakit copies the z-index of the popup to the backdrop, but only when the
  // popup mounts. If the stylesheets have not loaded yet, that is `auto`, and
  // the header of the page stays on top of the backdrop. So copy it again while
  // the popup is open. No dependencies: for a popup that mounts open, Ariakit
  // does it in a later render with the same props.
  useEffect(() => {
    const backdrop = backdropRef.current!;
    // Suspense takes it out of the page while it shows its fallback.
    const popup = isOpen && backdrop.isConnected && getPopup(backdrop);
    if (!popup) {
      return;
    }

    const { zIndex } = getComputedStyle(popup);
    // Still not loaded. Then the class of the backdrop sets it.
    const next = zIndex === 'auto' ? '' : zIndex;
    // `dimSafariBars` looks again after each write.
    if (backdrop.style.zIndex !== next) {
      backdrop.style.zIndex = next;
    }
  });

  return <div {...props} ref={forkedRef} />;
}
