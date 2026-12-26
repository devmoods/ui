// How far from the edge a swipe back can start, in px.
const EDGE_WIDTH = 28;

/** Whether `clientX` is where a swipe back from the edge of `panel` starts. */
export function isAtBackEdge(panel: Element, clientX: number) {
  const { left, right } = panel.getBoundingClientRect();
  const distance =
    getComputedStyle(panel).direction === 'rtl'
      ? right - clientX
      : clientX - left;
  return distance <= EDGE_WIDTH;
}
