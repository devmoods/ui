import { type RefObject, useReducer, useState } from 'react';

import { focusedElement } from './activeElement';
import { getToastRegions } from './toastRegion';
import { closestComposed, composedAncestors } from './usePortalRoot';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';

type DialogRef = RefObject<HTMLElement | null>;

// Ariakit does not make an element with this attribute inert. It is for
// backdrops, and empty means one of any dialog.
const LEFT_ALONE = 'data-backdrop';

// Every modal that is rendered, also the closed ones. They keep their portal
// in the page. A list, as a search in the page does not see shadow roots.
const modals = new Set<DialogRef>();

interface OpenModal {
  /** The modals that were open under it when it opened. They are inert. */
  covered: Set<DialogRef>;
  /** Lets Ariakit find out again what to make inert. */
  refresh: () => void;
}

// The modals that are open, in the order they opened.
const openModals = new Map<DialogRef, OpenModal>();
// What had focus when each modal opened.
const openers = new WeakMap<Element, { current: Element | null }>();

/** The portals of the modals that `element` is not in, with their modal. */
function otherPortals(element: Element) {
  const around = new Set(composedAncestors(element));
  const portals: [HTMLElement, DialogRef][] = [];

  for (const modal of modals) {
    // The dialog is a child of its portal, next to its backdrop.
    const portal = modal.current?.parentElement;
    if (
      portal &&
      portal.ownerDocument === element.ownerDocument &&
      !around.has(portal)
    ) {
      portals.push([portal, modal]);
    }
  }
  return portals;
}

/** The portals of the modals in the page that `element` is not in. */
export const getModalPortals = (element: Element) =>
  otherPortals(element).map(([portal]) => portal);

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
  const [treeKey, refresh] = useReducer((count: number) => count + 1, 0);

  useSafeLayoutEffect(() => {
    modals.add(dialogRef);
    return () => {
      modals.delete(dialogRef);
    };
  }, [dialogRef]);

  useSafeLayoutEffect(() => {
    if (!isOpen) {
      return;
    }
    const dialog = dialogRef.current;
    if (dialog) {
      opener.current = focusedElement() ?? null;
      openers.set(dialog, opener);
      // From here, one that opens on top makes this one inert.
      dialog.parentElement?.removeAttribute(LEFT_ALONE);
      moveToTop(dialog);
    }
    // Closed and opened again while one that opened on top of it is still
    // open. Now that one is under it. The others are not asked, as Ariakit
    // then also makes a popup inert that another library opened since.
    for (const other of openModals.values()) {
      if (other.covered.delete(dialogRef)) {
        other.refresh();
      }
    }

    openModals.set(dialogRef, { covered: new Set(openModals.keys()), refresh });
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
    unstable_treeSnapshotKey: treeKey,
  };
}

/**
 * What a modal gives to Ariakit's `getPersistentElements`, so it does not
 * make them inert: the toasts, so one shown while the modal is open can be
 * read and clicked, and the modals on top, as Ariakit can ask again while
 * they are open.
 *
 * A closed modal can open on top later, like a `Dialog` beside the `Modal`
 * with its button. In an inert portal nothing in it could be clicked. There
 * can be one in each row of a list, and Ariakit compares every persistent
 * element with all of them. So they get an attribute and are not in the list.
 */
function getPersistentElements(dialogRef: DialogRef) {
  const dialog = dialogRef.current;
  if (!dialog) {
    return [];
  }
  const open = Array.from(openModals.keys());
  const above = new Set(
    openModals.has(dialogRef) ? open.slice(open.indexOf(dialogRef) + 1) : [],
  );
  const persistent: HTMLElement[] = getToastRegions(dialog);

  for (const [portal, modal] of otherPortals(dialog)) {
    if (above.has(modal)) {
      persistent.push(portal);
    } else if (!openModals.has(modal)) {
      portal.setAttribute(LEFT_ALONE, '');
    }
  }
  return persistent;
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
  const isCovered = Array.from(openModals.keys()).some((modal) => {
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
 * `Modal` gets it. `null` when the button is still there, as Ariakit finds
 * it. But in a shadow root, Ariakit only sees the element around it.
 */
function openerOfClosed(opener: Element | null) {
  const seen = new Set<Element>();
  let element = opener;

  while (element) {
    const modal = closestComposed(element, '[data-dmk-modal]');
    if (!modal || modal.hasAttribute('data-open') || seen.has(modal)) {
      break;
    }
    seen.add(modal);
    element = openers.get(modal)?.current ?? null;
  }
  const root = element?.getRootNode() as Partial<ShadowRoot> | undefined;
  if (element === opener && !root?.host) {
    return null;
  }
  return element as HTMLElement | null;
}
