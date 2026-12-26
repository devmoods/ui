import { type ChangeEvent, type ChangeEventHandler } from 'react';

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

    // A handler can both cancel the click and change the controlled prop.
    // Wait out native rollback, then read the latest value from useResetChecked.
    const restore = () => {
      if (input.isConnected) {
        input.checked = input.defaultChecked;
      }
    };

    if (dispatched) {
      restore();
    } else {
      setTimeout(restore);
    }
  });
  return false;
}
