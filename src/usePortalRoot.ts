// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { use } from 'react';

/**
 * Where a popup in a portal goes. Give the result to `Ariakit.PortalContext`
 * around the popup, and `fixed` to the popup.
 *
 * Normally the portal goes to the body, or into the portal of an Ariakit
 * `Modal` around it. A native `<dialog>` opened with `showModal()` is in the
 * top layer and makes the rest of the page inert, so a popup on the body
 * would be hidden behind it and could not be used. Inside such a dialog the
 * portal goes into the dialog, with `fixed`, so the dialog's own overflow
 * does not cut it off.
 */
export function usePortalRoot(disclosure: HTMLElement | null | undefined) {
  const parent = use(Ariakit.PortalContext);
  const dialog = disclosure?.closest('dialog') ?? null;
  // The closest of the two wins. An Ariakit Modal inside a <dialog> keeps
  // its own portal.
  const inDialog = !!dialog && (!parent || parent.contains(dialog));
  return { root: inDialog ? dialog : parent, fixed: inDialog };
}
