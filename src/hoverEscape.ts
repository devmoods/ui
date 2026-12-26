// A hovered chart may not have focus. Let the focused control in its
// dialog handle Escape first, and leave nested popups alone.
const scope =
  'dialog, [popover], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

// Modal handles Escape in React, before it reaches the document.
export const modalHoverEscape = new WeakMap<
  Element,
  (event: KeyboardEvent) => void
>();

export function listenForHoverEscape(chart: HTMLElement, hide: () => void) {
  const dialog = chart.closest(scope);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) {
      return;
    }
    const owner = event
      .composedPath()
      .find((node) => (node as Element).matches?.(scope));
    if ((owner ?? null) !== dialog) {
      return;
    }
    event.preventDefault();
    hide();
  };

  if (dialog?.hasAttribute('data-dmk-modal')) {
    modalHoverEscape.set(dialog, onKeyDown);
    return () => {
      if (modalHoverEscape.get(dialog) === onKeyDown) {
        modalHoverEscape.delete(dialog);
      }
    };
  }

  const doc = chart.ownerDocument;
  doc.addEventListener('keydown', onKeyDown);
  return () => doc.removeEventListener('keydown', onKeyDown);
}
