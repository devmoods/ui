import {
  type ChangeEvent,
  type ChangeEventHandler,
  type MouseEvent,
} from 'react';

// React creates the change event before running onClick. A canceled click
// is visible on the native event even when the change still looks allowed.
export function checkedChange(
  event: ChangeEvent<HTMLInputElement>,
  checked: boolean | undefined,
  onChange?: ChangeEventHandler<HTMLInputElement>,
) {
  const input = event.currentTarget;
  const previous = !input.checked;
  if (!event.nativeEvent.defaultPrevented) {
    onChange?.(event);
  }
  if (!event.defaultPrevented && !event.nativeEvent.defaultPrevented) {
    return true;
  }

  // A real click can run a microtask during dispatch, before rollback.
  // A scripted click can finish and even reset the form before it runs.
  queueMicrotask(() => {
    const dispatched = event.nativeEvent.eventPhase === Event.NONE;
    if (checked === undefined) {
      // Sync React's tracker without undoing a reset after a scripted click.
      if (input.isConnected) {
        input.checked = dispatched ? input.checked : previous;
      }
      return;
    }

    afterRollback(dispatched, () => restore(input));
  });
  return false;
}

function afterRollback(dispatched: boolean, callback: () => void) {
  if (dispatched) {
    callback();
  } else {
    setTimeout(callback);
  }
}

function restore(input: HTMLInputElement) {
  if (input.isConnected) {
    input.checked = input.defaultChecked;
  }
}

// Capture can select a third radio before React even checks for a change.
// Watch the click itself. After native rollback, put the whole group back
// on the latest controlled selection, including a new choice from the app.
export function watchRadioClick(event: MouseEvent<HTMLElement>) {
  if ((event.target as Element).tagName !== 'INPUT') {
    return;
  }
  const { currentTarget: group, nativeEvent } = event;
  queueMicrotask(() => {
    afterRollback(nativeEvent.eventPhase === Event.NONE, () => {
      if (!nativeEvent.defaultPrevented || !group.isConnected) {
        return;
      }
      for (const radio of group.querySelectorAll<HTMLInputElement>(
        ':scope > input[type="radio"], :scope > label > input[type="radio"]',
      )) {
        restore(radio);
      }
    });
  });
}
