import { type ComponentProps, useRef } from 'react';

import { dimSafariBars } from './safariBars';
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

  return <div {...props} ref={forkedRef} />;
}
