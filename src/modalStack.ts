import { type RefObject, useState } from 'react';

import { getToastRegions } from './toastRegion';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';

type DialogRef = RefObject<HTMLElement | null>;

// The modals that are open, in the order they opened.
const openModals = new Set<DialogRef>();
// What had focus when each modal opened.
const openers = new WeakMap<Element, { current: Element | null }>();

/**
 * The portals of the modals in the page that `element` is not in. The dialog
 * is a child of its portal, next to its backdrop.
 */
export function getModalPortals(
  element: Element,
  include: (modal: Element) => boolean = () => true,
) {
  return Array.from(element.ownerDocument.querySelectorAll('[data-dmk-modal]'))
    .filter(include)
    .map((modal) => modal.parentElement)
    .filter((portal) => portal != null && !portal.contains(element))
    .map((portal) => portal!);
}

/**
 * Lets modals open on top of each other, wherever they are in the page. Give
 * the result to the Ariakit dialog. `finalFocus` is where focus goes when it
 * closes, if the app knows a better place than what had focus.
 */
export function useModalStack(
  isOpen: boolean,
  dialogRef: DialogRef,
  finalFocus?: DialogRef | null,
) {
  const [opener] = useState<{ current: Element | null }>({ current: null });

  useSafeLayoutEffect(() => {
    if (!isOpen) {
      return;
    }
    const dialog = dialogRef.current;
    if (dialog) {
      opener.current = dialog.ownerDocument.activeElement;
      openers.set(dialog, opener);
      moveToTop(dialog);
    }

    openModals.add(dialogRef);
    return () => {
      openModals.delete(dialogRef);
    };
  }, [isOpen, dialogRef, opener]);

  const [closedFocus] = useState(() => ({
    get current() {
      return openerOfClosed(opener.current);
    },
  }));

  return {
    finalFocus: finalFocus ?? closedFocus,
    getPersistentElements: () => getPersistentElements(dialogRef),
  };
}

/**
 * What a modal gives to Ariakit's `getPersistentElements`, so it does not
 * make them inert:
 * - The toasts, so one shown while the modal is open can be read and
 *   clicked.
 * - The closed modals. They keep their portal in the page, and one of them
 *   can open on top, like a `Dialog` beside the `Modal` with its button. In
 *   an inert portal nothing in it could be clicked.
 */
function getPersistentElements(dialogRef: DialogRef) {
  const dialog = dialogRef.current;
  if (!dialog) {
    return [];
  }
  // Ariakit can ask again while others are open on top.
  const open = Array.from(openModals);
  const above = new Set<Element | null>(
    openModals.has(dialogRef)
      ? open.slice(open.indexOf(dialogRef) + 1).map((modal) => modal.current)
      : [],
  );
  return [
    ...getToastRegions(dialog),
    ...getModalPortals(
      dialog,
      (modal) => !modal.hasAttribute('data-open') || above.has(modal),
    ),
  ];
}

/**
 * Modals have the same z-index, so the last portal in the page is on top,
 * and a closed modal can have its portal before one that is open. Not moved
 * without a reason: that would load an iframe in it again.
 */
function moveToTop(dialog: HTMLElement) {
  const portal = dialog.parentElement;
  const root = portal?.parentElement;
  if (!portal || !root) {
    return;
  }
  const isCovered = Array.from(openModals).some((modal) => {
    const other = modal.current?.parentElement;
    return (
      other?.parentElement === root &&
      portal.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING
    );
  });
  if (isCovered) {
    root.append(portal);
  }
}

/**
 * When a `Dialog` and the `Modal` it was opened from close at once, the
 * button in the `Modal` can not take focus. Then the one that opened the
 * `Modal` gets it. `null` when the button is still there.
 */
function openerOfClosed(opener: Element | null) {
  const seen = new Set<Element>();
  let element = opener;

  while (element) {
    const modal = element.closest('[data-dmk-modal]');
    if (!modal || modal.hasAttribute('data-open') || seen.has(modal)) {
      break;
    }
    seen.add(modal);
    element = openers.get(modal)?.current ?? null;
  }
  return element === opener ? null : (element as HTMLElement | null);
}
