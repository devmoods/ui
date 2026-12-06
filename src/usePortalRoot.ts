// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { use, useEffect, useRef } from 'react';

/**
 * Where the portal of a popup goes, and how it handles Escape. Give `root`
 * to `Ariakit.PortalContext` around the popup, and `fixed` and
 * `hideOnEscape` to the popup.
 *
 * Normally the portal goes to the body, or into the portal of an Ariakit
 * `Modal` around it. Some parents must keep the popup inside them:
 * - A native `<dialog>` opened with `showModal()`, or an element opened
 *   with `showPopover()`, is in the top layer. A popup on the body would be
 *   behind it, and a modal dialog makes it inert.
 * - A `<form>` owns only the fields and buttons inside it. Outside it, the
 *   fields are not submitted and a submit button does nothing.
 * Inside these the portal goes into the parent, with `fixed`, so a parent
 * with overflow hidden (a Panel) does not cut it off. A parent with a
 * `transform` holds fixed elements, so overflow inside it can still cut
 * the popup off.
 */
export function usePortalRoot(store: Ariakit.DisclosureStore) {
  const disclosure = Ariakit.useStoreState(store, 'disclosureElement');
  const parent = use(Ariakit.PortalContext);
  const container =
    disclosure?.closest<HTMLElement>('dialog, form, [popover]') ?? null;
  // The closest of the two wins. An Ariakit Modal inside a <dialog> keeps
  // its own portal.
  const inContainer = !!container && (!parent || parent.contains(container));

  // Escape that closes the popup must not also close a native <dialog>
  // around it. The dialog closes in the default action of the key press,
  // after every handler, and first sends `cancel`. Prevent that when this
  // popup closed on the same key press. A field in the popup that keeps it
  // open, for example to cancel an edit, prevents the key press itself, so
  // the dialog gets no `cancel` then.
  const dialog = disclosure?.closest('dialog') ?? null;
  const closedOnEscape = useRef(false);
  useEffect(() => {
    if (!dialog) {
      return;
    }
    const win = dialog.ownerDocument.defaultView;
    // Runs before Ariakit's listeners, so each key press starts clean.
    const onKeyDown = () => {
      closedOnEscape.current = false;
    };
    const onCancel = (event: Event) => {
      if (closedOnEscape.current && !store.getState().open) {
        event.preventDefault();
      }
      closedOnEscape.current = false;
    };
    win?.addEventListener('keydown', onKeyDown, true);
    dialog.addEventListener('cancel', onCancel);
    return () => {
      win?.removeEventListener('keydown', onKeyDown, true);
      dialog.removeEventListener('cancel', onCancel);
    };
  }, [dialog, store]);

  return {
    root: inContainer ? container : parent,
    fixed: inContainer,
    // Ariakit asks this only when Escape is for this popup.
    hideOnEscape: () => {
      closedOnEscape.current = true;
      return true;
    },
  };
}
