/**
 * Scrolls a popup that scrolls, and not the page, so the focused element in
 * it can be seen. The date pickers focus a day without scrolling, as their
 * popup is not placed yet then (see `useAutoFocusDay` in Calendar.tsx). Once
 * it is placed, it can be lower than the day. Not exported from the package.
 */
export function revealFocusInPopup(popup: HTMLElement | null) {
  // From the popup's own root: in a shadow root, the document only knows
  // the host.
  const root = popup?.getRootNode() as Document | ShadowRoot | undefined;
  const focused = root?.activeElement;
  if (!popup || !focused || focused === popup || !popup.contains(focused)) {
    return;
  }
  // Inside the popup's padding, in whole pixels, as the browser can round
  // the scroll position.
  const style = getComputedStyle(popup);
  const rect = popup.getBoundingClientRect();
  const top = rect.top + (parseFloat(style.paddingTop) || 0);
  const bottom = rect.bottom - (parseFloat(style.paddingBottom) || 0);
  const target = focused.getBoundingClientRect();
  if (target.bottom > bottom) {
    // Not past the top of the element, when it is higher than the popup.
    popup.scrollTop += Math.ceil(
      Math.min(target.bottom - bottom, target.top - top),
    );
  } else if (target.top < top) {
    popup.scrollTop -= Math.ceil(top - target.top);
  }
}
