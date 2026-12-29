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

  // After each render, as Ariakit writes `auto` again in a later render for a
  // popup that mounts open.
  useEffect(() => {
    if (isOpen) {
      matchPopupLayer(backdropRef.current!);
    }
  });

  // The styles can also load while the popup is open.
  useEffect(
    () => (isOpen ? watchStylesheets(backdropRef.current!) : undefined),
    [isOpen],
  );

  return <div {...props} ref={forkedRef} />;
}

/**
 * Puts the backdrop on the layer of its popup. Ariakit copies the z-index of
 * the popup, but only when the popup mounts. If the stylesheets have not loaded
 * yet, that is `auto`, and then the header of the page stays on top of the
 * backdrop. An `auto` is copied too: on another layer than its popup, the
 * backdrop would take the taps on it.
 */
function matchPopupLayer(backdrop: HTMLElement) {
  // Suspense takes it out of the page while it shows its fallback.
  const popup = backdrop.isConnected && getPopup(backdrop);
  if (!popup) {
    return;
  }

  const { zIndex } = getComputedStyle(popup);
  setLayer(backdrop, zIndex);

  // Ariakit puts the sheet of a Picker in a fixed element next to the backdrop,
  // and copies the z-index to it only when the sheet opens. The sheet can not
  // get out of the layer of that element.
  const wrapper = popup.parentElement;
  if (wrapper && wrapper !== backdrop.parentElement) {
    setLayer(wrapper, zIndex);
  }
}

function setLayer(element: HTMLElement, zIndex: string) {
  // `dimSafariBars` looks again after each write to the backdrop.
  if (element.style.zIndex !== zIndex) {
    element.style.zIndex = zIndex;
  }
}

/** Matches the layer again when a stylesheet loads, until the cleanup. */
function watchStylesheets(backdrop: HTMLElement) {
  let frame = 0;

  const onLoad = ({ target }: Event) => {
    if (['LINK', 'STYLE'].includes((target as Element).tagName)) {
      cancelAnimationFrame(frame);
      // The app can turn the stylesheet on in its own load handler.
      frame = requestAnimationFrame(() => matchPopupLayer(backdrop));
    }
  };

  // In a web component, the shadow root has stylesheets of its own. Safari
  // also waits for a stylesheet that fails.
  const roots = new Set([backdrop.ownerDocument, backdrop.getRootNode()]);

  for (const root of roots) {
    root.addEventListener('load', onLoad, true);
    root.addEventListener('error', onLoad, true);
  }

  return () => {
    cancelAnimationFrame(frame);
    for (const root of roots) {
      root.removeEventListener('load', onLoad, true);
      root.removeEventListener('error', onLoad, true);
    }
  };
}
