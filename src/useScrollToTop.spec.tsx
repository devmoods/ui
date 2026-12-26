import { render, renderHook } from '@testing-library/react';

import { ScrollToTop, useScrollToTop } from './useScrollToTop';

beforeEach(() => {
  window.scrollTo = vi.fn();
});

test('scrolls to the top on mount', () => {
  renderHook(() => useScrollToTop());

  expect(window.scrollTo).toHaveBeenCalledWith({
    top: 0,
    left: 0,
    behavior: 'instant',
  });
});

test('does not scroll again on rerender', () => {
  const { rerender } = renderHook(() => useScrollToTop());
  rerender();

  expect(window.scrollTo).toHaveBeenCalledTimes(1);
});

test('ScrollToTop scrolls and renders nothing', () => {
  const { container } = render(<ScrollToTop />);

  expect(window.scrollTo).toHaveBeenCalledWith({
    top: 0,
    left: 0,
    behavior: 'instant',
  });
  expect(container).toBeEmptyDOMElement();
});
