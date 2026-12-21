/**
 * The attribute on the element that `ToastProvider` shows the toasts in.
 * In its own file, so a Modal can find the toasts without the code of
 * Toast.
 */
export const TOAST_REGION = 'data-dmk-toasts';
// A drawer only watches the paths to existing regions. A provider can
// appear inside an inert branch, or move its region into a native dialog.
export const toastRegionListeners = new Set<() => void>();

/**
 * The toast regions in the page of `element`. A modal gives them to
 * Ariakit's `getPersistentElements`, so a toast shown while the modal is
 * open is not inert or hidden from screen readers, and a click on it does
 * not close the modal.
 */
export function getToastRegions(element: Element | null) {
  return element
    ? Array.from(
        element.ownerDocument.querySelectorAll<HTMLElement>(
          `[${TOAST_REGION}]`,
        ),
      )
    : [];
}

const isModalDialog = (element: Element): element is HTMLDialogElement => {
  try {
    return element.matches('dialog:modal');
  } catch {
    // A browser that does not know :modal.
    return false;
  }
};

/**
 * The native `<dialog>` opened with `showModal()` that is on top, or
 * `null`. It makes the rest of the page inert, also elements in the top
 * layer, so the toasts must be inside it.
 */
export function topModalDialog(doc: Document) {
  // Only the top modal dialog is not inert, so focus is in it, when it is
  // in a dialog. Also through the shadow roots of web components.
  let focused = doc.activeElement;

  while (focused?.shadowRoot?.activeElement) {
    focused = focused.shadowRoot.activeElement;
  }
  for (
    let node: Element | null = focused;
    node;
    node =
      node.assignedSlot ??
      node.parentElement ??
      ((node.getRootNode() as Partial<ShadowRoot>).host || null)
  ) {
    if (isModalDialog(node)) {
      return node;
    }
  }
  // Without focus, the last one in the page.
  const open = Array.from(doc.querySelectorAll('dialog[open]'));
  return open.filter(isModalDialog).at(-1) ?? null;
}

/**
 * Shows a `[popover]` again, so it is on top of what opened since it was
 * shown. Browsers without popovers show it with CSS.
 */
export function showOnTop(element: HTMLElement) {
  if (typeof element.showPopover !== 'function') {
    return;
  }
  // Focus in it, like on the Undo of another toast, means nothing took
  // focus since, so it is still on top. Hiding it would move focus away
  // and back, and run blur and focus handlers.
  // Checked at each level, so focus inside a web component in a toast, and
  // a region inside a shadow root, both count.
  for (
    let focused = element.ownerDocument.activeElement;
    focused;
    focused = focused.shadowRoot?.activeElement ?? null
  ) {
    if (element.contains(focused)) {
      return;
    }
  }
  try {
    if (element.matches(':popover-open')) {
      element.hidePopover();
    }
    element.showPopover();
  } catch {
    // Not in the page.
  }
}
