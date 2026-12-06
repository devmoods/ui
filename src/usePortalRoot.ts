// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { use, useRef } from 'react';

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
  // A popup without a button, like the calendar of a DatePicker, is placed
  // by the field it belongs to.
  const disclosure = Ariakit.useStoreState(
    store,
    (state) => state.disclosureElement ?? state.anchorElement,
  );
  const parent = use(Ariakit.PortalContext);
  // The closest of these and an Ariakit Modal's portal wins. An Ariakit
  // Modal inside a <dialog> keeps its own portal.
  const isInside = <T extends Element>(
    element: T | null | undefined,
  ): element is T => !!element && (!parent || parent.contains(element));
  const form = inForm ? disclosure?.closest('form') : null;
  const topLayer = disclosure?.closest<HTMLElement>('dialog, [popover]');
  // In place it also stays in a <dialog> around the form.
  const inPlace = isInside(form);
  const inTopLayer = !inPlace && isInside(topLayer);

  // A portal leaves the section of the page the button is in. Keep its
  // language, so a screen reader reads the popup in the right voice.
  const lang = disclosure?.closest('[lang]')?.getAttribute('lang') ?? undefined;

  return {
    portal: !inPlace,
    root: inTopLayer ? topLayer : parent,
    // In the top layer, a popup inside another popup goes into that one's
    // portal, and must be fixed too, or the dialog's overflow cuts it off.
    fixed: inPlace || !!topLayer,
    lang: inPlace ? undefined : lang,
  };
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
  const escape = useRef<KeyboardEvent | null>(null);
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
    hideOnEscape: (event: KeyboardEvent) => {
      escape.current = event;
      setTimeout(() => {
        escape.current = null;
      });
      return true;
    },
  };
}
