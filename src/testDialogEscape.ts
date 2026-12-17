import { onTestFinished } from 'vitest';

/**
 * For tests: what Chrome does on Escape in a `<dialog>`, which jsdom does
 * not. After the key press, unless its default was prevented, it sends
 * `cancel` to the dialog, and closes the dialog unless that is prevented.
 * The `cancel` comes before the next task, like in a browser.
 *
 * Like Chrome, the page can prevent `cancel` only once per user action: a
 * click, a tap or a key press other than Escape. After that, `cancel` can
 * not be prevented, and the dialog closes.
 *
 * A copy of the key press that a script sends while the first one is
 * still handled, like Ariakit does for the active item of a list, does not
 * count. In a browser such a copy is not trusted, so it does not close the
 * dialog.
 *
 * `closed` gets one entry per Escape: whether the dialog would close.
 */
export function watchDialogEscape(dialog: HTMLElement) {
  const closed: boolean[] = [];
  let activated = true;
  const onActivation = (event: Event) => {
    if (!(event instanceof KeyboardEvent) || event.key !== 'Escape') {
      activated = true;
    }
  };
  let handling = false;
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || handling) {
      return;
    }
    // A script sends its copy before the key press ends, and so before
    // this microtask.
    handling = true;
    queueMicrotask(() => {
      handling = false;
    });
    // After every handler of the key press, before the next task.
    queueMicrotask(() => {
      if (event.defaultPrevented) {
        closed.push(false);
        return;
      }
      const cancel = new Event('cancel', { cancelable: activated });
      const prevented = !dialog.dispatchEvent(cancel);
      if (prevented) {
        activated = false;
      }
      closed.push(!prevented);
    });
  };
  const win = window;
  win.addEventListener('keydown', onActivation, true);
  win.addEventListener('pointerdown', onActivation, true);
  win.addEventListener('keydown', onKeyDown, true);
  onTestFinished(() => {
    win.removeEventListener('keydown', onActivation, true);
    win.removeEventListener('pointerdown', onActivation, true);
    win.removeEventListener('keydown', onKeyDown, true);
  });
  return {
    closed,
    /** A `cancel` that does not come from Escape, like `requestClose()`. */
    requestClose: () =>
      dialog.dispatchEvent(new Event('cancel', { cancelable: true })),
  };
}
