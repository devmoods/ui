/**
 * Whether the key belongs to an input method, like one for Japanese or
 * Chinese, that is still composing. Enter picks a word there and Escape
 * cancels one, so they must not also close a popup or clear a field.
 *
 * Safari ends the composing with a keydown that is not marked as such, and
 * only has `keyCode` 229.
 */
export function isComposingKey(event: KeyboardEvent) {
  // oxlint-disable-next-line typescript/no-deprecated
  return event.isComposing || event.keyCode === 229;
}

/**
 * Whether `event` is the copy of `inputKey` that Ariakit sends to the active
 * option, while the key press in the text field is still being handled.
 */
export const isCopyOfKey = (
  event: KeyboardEvent,
  inputKey: KeyboardEvent | null,
): inputKey is KeyboardEvent =>
  inputKey !== null && inputKey !== event && inputKey.eventPhase !== Event.NONE;

/**
 * The same, for a key of an input method. Prevent it, or the Enter that picks
 * a word there also chooses the option. The copy itself does not say that an
 * input method is composing.
 */
export const isCopyOfComposingKey = (
  event: KeyboardEvent,
  inputKey: KeyboardEvent | null,
) => isCopyOfKey(event, inputKey) && isComposingKey(inputKey);
