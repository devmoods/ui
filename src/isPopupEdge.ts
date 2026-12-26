/**
 * Whether Tab, or Shift+Tab, on `target` leaves the popup. A popup in a
 * portal is at the end of the page, so the browser would move focus to the
 * top or the bottom of the page, and not to what is next to the field.
 */
export function isPopupEdge(
  popup: HTMLElement,
  target: EventTarget,
  backwards: boolean,
) {
  const stops = Array.from(popup.querySelectorAll('button')).filter(
    (button) => !button.disabled && button.tabIndex >= 0,
  );
  return backwards
    ? target === stops[0] || target === popup
    : target === stops.at(-1);
}
