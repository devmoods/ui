// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { use, useEffect, useRef } from 'react';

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
 * Where a popup goes, and how it handles Escape. Give `root` to
 * `Ariakit.PortalContext` around the popup, and `portal`, `fixed`, `lang`
 * and `hideOnEscape` to the popup.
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
  store: Ariakit.DisclosureStore,
  { inForm = false }: PortalRootOptions = {},
) {
  const disclosure = Ariakit.useStoreState(store, 'disclosureElement');
  const parent = use(Ariakit.PortalContext);
  // The closest of these and an Ariakit Modal's portal wins. An Ariakit
  // Modal inside a <dialog> keeps its own portal.
  const isInside = (element: Element | null | undefined) =>
    !!element && (!parent || parent.contains(element));
  const form = inForm ? disclosure?.closest('form') : null;
  const topLayer = disclosure?.closest<HTMLElement>('dialog, [popover]');
  // In place it also stays in a <dialog> around the form.
  const inPlace = isInside(form);
  const inTopLayer = !inPlace && isInside(topLayer);

  // A portal leaves the section of the page the button is in. Keep its
  // language, so a screen reader reads the popup in the right voice.
  const lang = disclosure?.closest('[lang]')?.getAttribute('lang') ?? undefined;

  // Escape that closes the popup must not also close a native <dialog>
  // around it. The dialog closes in the default action of the key press,
  // after every handler, and first sends `cancel`. Prevent that when this
  // popup closed on the same key press. A field in the popup that keeps it
  // open, for example to cancel an edit, prevents the key press itself, so
  // the dialog gets no `cancel` then.
  const dialog = disclosure?.closest('dialog') ?? null;
  const escapeClosed = useRef(false);
  useEffect(() => {
    if (!dialog) {
      return;
    }
    const onCancel = (event: Event) => {
      if (escapeClosed.current && !store.getState().open) {
        event.preventDefault();
      }
    };
    dialog.addEventListener('cancel', onCancel);
    return () => dialog.removeEventListener('cancel', onCancel);
  }, [dialog, store]);

  return {
    portal: !inPlace,
    root: inTopLayer ? (topLayer ?? null) : parent,
    fixed: inPlace || inTopLayer,
    lang: inPlace ? undefined : lang,
    // Ariakit asks this when Escape is for this popup. It holds only for
    // this key press: `cancel` comes in the same task, so a later `cancel`,
    // like from a close button, is left alone.
    hideOnEscape: () => {
      escapeClosed.current = true;
      setTimeout(() => {
        escapeClosed.current = false;
      });
      return true;
    },
  };
}
