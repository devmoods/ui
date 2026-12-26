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
