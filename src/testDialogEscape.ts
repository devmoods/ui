import { onTestFinished } from 'vitest';

/**
 * For tests: what a browser does on Escape in a `<dialog>`, which jsdom
 * does not. After the key press, unless its default was prevented, it sends
 * `cancel` to the dialog, and closes the dialog unless that is prevented.
 * The `cancel` comes before the next task, like in a browser.
 *
 * `closed` gets one entry per Escape: whether the dialog would close.
 */
export function watchDialogEscape(dialog: HTMLElement) {
  const closed: boolean[] = [];
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') {
      return;
    }
    // After every handler of the key press, before the next task.
    queueMicrotask(() => {
      closed.push(
        !event.defaultPrevented &&
          dialog.dispatchEvent(new Event('cancel', { cancelable: true })),
      );
    });
  };
  window.addEventListener('keydown', onKeyDown, true);
  onTestFinished(() => window.removeEventListener('keydown', onKeyDown, true));
  return {
    closed,
    /** A `cancel` that does not come from Escape, like `requestClose()`. */
    requestClose: () =>
      dialog.dispatchEvent(new Event('cancel', { cancelable: true })),
  };
}
