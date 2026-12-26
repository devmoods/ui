// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  createContext,
  use,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from 'react';

import { useClientOnly } from './ClientOnly';
import { isComposingKey } from './isComposingKey';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';

export interface PortalRootOptions {
  /**
   * Render in place, without a portal, inside a `<form>`. For popups with
   * fields and buttons: a form owns only the controls inside it, and the
   * order of its submit buttons and a `<fieldset disabled>` around them
   * follow the DOM.
   */
  inForm?: boolean;
}

/**
 * Where a popup goes. Give `root` to `Ariakit.PortalContext` around the
 * popup, and `portal`, `fixed` and `lang` to the popup.
 *
 * Normally the popup is in a portal on the body, or in the portal of an
 * Ariakit `Modal` around it, so a parent with overflow hidden does not cut
 * it off. Some parents must keep it inside them:
 * - A native `<dialog>` opened with `showModal()`, or an element opened
 *   with `showPopover()`, is in the top layer. A popup on the body would be
 *   behind it, and a modal dialog makes it inert. The portal goes into it.
 * - With `inForm`, a `<form>`. The popup stays in place.
 * Inside these the popup is `fixed`, so a parent with overflow hidden (a
 * Panel) does not cut it off. A parent with a `transform` holds fixed
 * elements, so overflow inside it can still cut the popup off.
 */
export function usePortalRoot(
  store: Ariakit.PopoverStore,
  { inForm = false }: PortalRootOptions = {},
) {
  // The element the popup is placed by: its button, or the field of a
  // DatePicker. Not the disclosure first: Ariakit can record another
  // element there, like the calendar button next to the field.
  const field = Ariakit.useStoreState(
    store,
    (state) => state.anchorElement ?? state.disclosureElement,
  );
  return usePortalRootOf(field, { inForm });
}

/**
 * Like `usePortalRoot`, for a popup that is not from Ariakit, like the one
 * of Sparkline. `field` is the element the popup is placed by. Put the
 * popup in a portal in `root`, or on the body when it is `null`.
 */
export function usePortalRootOf(
  field: Element | null | undefined,
  options?: PortalRootOptions,
) {
  const context = use(Ariakit.PortalContext);
  const place = portalRootOf(field, context, options);
  // When the page gets a new lang, React sets it after this renders. So it
  // is read again after each render, and the popup renders again only when
  // it changed. There are no deps on purpose: the change is in the page,
  // not in props.
  const [, recheck] = useReducer((count: number) => count + 1, 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useSafeLayoutEffect(() => {
    if (portalRootOf(field, context, options).lang !== place.lang) {
      recheck();
    }
  });
  return place;
}

/**
 * Like `usePortalRootOf`, for a popup that is not opened from a button or a
 * field, like a Modal: the place is where the popup is in the page.
 *
 * A portal on the body would be behind a native <dialog> or [popover] the
 * popup is in, and inert, so it goes into that. It keeps the language there
 * too. To find it, render `<template ref={place.marker} />` while
 * `place.needsMarker`. It is there for one render in the browser, before
 * the page is drawn. It is gone after, so `:last-child` and the like in the
 * page do not change. Ariakit makes the portal also when the popup is
 * closed, so render the popup only when `place.found`. Its portal is then
 * made in the right place, and never moved.
 *
 * The element the template was in stays while the popup is mounted. The
 * place is found from it on each render, so a new `lang` is followed.
 */
export function usePortalPlace() {
  const isClient = useClientOnly();
  const [parent, setParent] = useState<Element | null>(null);
  const given = use(PortalPlaceContext);
  const givenField = given?.field.isConnected ? given.field : null;
  const live = usePortalRootOf(given ? givenField : parent);
  // The portal stays where it was made. The language follows the page
  // while the element is there.
  const place = given
    ? { ...given.place, lang: givenField ? live.lang : given.place.lang }
    : live;
  const marker = useCallback((element: HTMLTemplateElement | null) => {
    if (element) {
      // In the light DOM of a web component, the slot it is shown in leads
      // to a <dialog> in the shadow root.
      setParent(
        element.assignedSlot ??
          element.parentElement ??
          element.ownerDocument.documentElement,
      );
    }
  }, []);
  return {
    ...place,
    finalFocus: given?.finalFocus,
    found: given != null || parent != null,
    needsMarker: isClient && given == null && parent == null,
    marker,
  };
}

/**
 * A place for `usePortalPlace` to use, in place of where the popup is. For
 * a popup rendered by a provider at the root of the app, that shows in the
 * part of the page that asked for it, like `useConfirm`. `field` is the
 * element that asked, and `place` its `portalRootOf` when it asked. The
 * element, like an item of a menu, can be gone when the popup shows.
 */
export const PortalPlaceContext = createContext<{
  field: Element;
  place: PortalRoot;
  finalFocus: RefObject<HTMLElement | null> | null;
} | null>(null);

export type PortalRoot = ReturnType<typeof portalRootOf>;

/**
 * `usePortalRootOf`, outside of render. `context` is the value of
 * `Ariakit.PortalContext` where the popup is.
 */
export function portalRootOf(
  field: Element | null | undefined,
  context: HTMLElement | null,
  { inForm = false }: PortalRootOptions = {},
) {
  // A portal the field is not in does not count, like when React's
  // createPortal put the field somewhere else in the page.
  const parent =
    context && field && !composedContains(context, field) ? null : context;
  // The closest of these and an Ariakit Modal's portal wins. An Ariakit
  // Modal inside a <dialog> keeps its own portal.
  const isInside = <T extends Element>(
    element: T | null | undefined,
  ): element is T =>
    !!element && (!parent || composedContains(parent, element));
  // Not through a shadow root: a form there does not own the controls in it.
  const form = inForm ? field?.closest('form') : null;
  const topLayer = closestComposed<HTMLElement>(field, 'dialog, [popover]');
  // In place it also stays in a <dialog> around the form.
  const inPlace = isInside(form);
  const inTopLayer = !inPlace && isInside(topLayer);

  // A portal leaves the section of the page the button is in. Keep its
  // language, so a screen reader reads the popup in the right voice.
  const lang = closestComposed(field, '[lang]')?.getAttribute('lang');

  return {
    portal: !inPlace,
    root: inTopLayer ? topLayer : parent,
    // In the top layer, a popup inside another popup goes into that one's
    // portal, and must be fixed too, or the dialog's overflow cuts it off.
    fixed: inPlace || !!topLayer,
    lang: inPlace ? undefined : (lang ?? undefined),
  };
}

// The element and its parents as they are shown: into the slot an element
// is shown in, and out of a shadow root to its host. So a field in a web
// component, or in the slot of one, finds the <dialog> that shows it.
/** The element, then its parents, also out of shadow roots and slots. */
export function* composedAncestors(element: Element) {
  for (
    let node: Element | null = element;
    node;
    node =
      node.assignedSlot ??
      node.parentElement ??
      ((node.getRootNode() as Partial<ShadowRoot>).host || null)
  ) {
    yield node;
  }
}

export function closestComposed<T extends Element = Element>(
  element: Element | null | undefined,
  selector: string,
) {
  if (element) {
    for (const node of composedAncestors(element)) {
      if (node.matches(selector)) {
        return node as T;
      }
    }
  }
  return null;
}

function composedContains(ancestor: Element, element: Element) {
  for (const node of composedAncestors(element)) {
    if (node === ancestor) {
      return true;
    }
  }
  return false;
}

/**
 * Escape that closes a popup must not also close a native `<dialog>`
 * around it. Give `hideOnEscape` to the popup and `onOpenChange` to its
 * store's `setOpen`.
 *
 * It prevents the default of that key press, but only once the popup has
 * closed on it: a field in the popup handles the key press first, and can
 * prevent it to keep the popup open, for example to cancel an edit. Ariakit
 * calls `setOpen` at once when the popup closes, still in the key press.
 * Not with `cancel` on the dialog: Chrome lets a page prevent that only
 * once per user action, and Escape is not one.
 */
export function usePopupEscape() {
  // The native event, or React's, which Ariakit can also give.
  type Escape = KeyboardEvent | ReactKeyboardEvent;
  const escape = useRef<Escape | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  return {
    onOpenChange: (open: boolean) => {
      const event = escape.current;
      if (!open && event && !event.defaultPrevented) {
        event.preventDefault();
      }
    },
    // Ariakit asks this when Escape is for this popup, before a field in it
    // handles the key press. Kept only for this key press.
    // Each key press is its own task, so the next one finds it cleared.
    hideOnEscape: (event: Escape) => {
      // Let the input method cancel a candidate without closing the popup.
      const nativeEvent = 'nativeEvent' in event ? event.nativeEvent : event;
      if (isComposingKey(nativeEvent)) {
        return false;
      }
      escape.current = event;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        if (escape.current === event) {
          escape.current = null;
        }
      });
      return true;
    },
  };
}
