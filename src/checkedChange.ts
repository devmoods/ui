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

  // The browser rolls back the click after React restores controlled
  // inputs. Sync the check and React's tracker again so the form and the
  // next click see the same value. useResetChecked keeps defaultChecked
  // current for a controlled input, also if the handler changed it.
  queueMicrotask(() => {
    if (input.isConnected) {
      input.checked = checked === undefined ? previous : input.defaultChecked;
    }
  });
  return false;
}
