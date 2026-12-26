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

  // A real click can run this microtask during dispatch, before rollback.
  // A scripted click can finish and even reset the form before it runs.
  // Sync React's tracker with the value that will survive in each case.
  queueMicrotask(() => {
    if (!input.isConnected) {
      return;
    }
    // useResetChecked keeps defaultChecked equal to the controlled prop.
    if (checked !== undefined) {
      input.checked = input.defaultChecked;
    } else {
      input.checked =
        event.nativeEvent.eventPhase === Event.NONE ? input.checked : previous;
    }
  });
  return false;
}
