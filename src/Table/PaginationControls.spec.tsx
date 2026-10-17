import { act, renderHook } from '@testing-library/react';

import { usePaginationControls } from './PaginationControls';

const items = (count: number) => Array.from({ length: count }, (_, i) => i);

test('paginate returns the items on the current page', () => {
  const { result } = renderHook(() => usePaginationControls(25));

  act(() => result.current.props.onPageChange(3));

  expect(result.current.props.page).toBe(3);
  expect(result.current.paginate(items(25))).toEqual(items(25).slice(20));
});

test('stays on a page that exists when the total shrinks', () => {
  const { result, rerender } = renderHook(
    ({ total }) => usePaginationControls(total),
    { initialProps: { total: 100 } },
  );
  act(() => result.current.props.onPageChange(5));

  rerender({ total: 15 });

  expect(result.current.props.page).toBe(2);
  expect(result.current.paginate(items(15))).toEqual(items(15).slice(10));

  // It does not jump back to page 5 when the total grows again.
  rerender({ total: 100 });
  expect(result.current.props.page).toBe(2);
});

test('shows page 1 when there are no items', () => {
  const { result, rerender } = renderHook(
    ({ total }) => usePaginationControls(total),
    { initialProps: { total: 30 } },
  );
  act(() => result.current.props.onPageChange(3));

  rerender({ total: 0 });

  expect(result.current.props.page).toBe(1);
});

test('changing the page size keeps the page within range', () => {
  const { result } = renderHook(() => usePaginationControls(30));
  act(() => result.current.props.onPageChange(3));

  act(() => result.current.props.onLimitChange(20));

  expect(result.current.props.limit).toBe(20);
  expect(result.current.props.page).toBe(2);
});
