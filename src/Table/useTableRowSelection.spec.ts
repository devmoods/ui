import { act, renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';

import { useTableRowSelection } from './useTableRowSelection';

function setup(initialIds: string[]) {
  return renderHook(({ ids }) => useTableRowSelection(ids), {
    initialProps: { ids: initialIds },
  });
}

test('toggle and toggleAll select, clear, and ignore unknown or duplicate ids', () => {
  const { result, unmount } = setup(['1', '2']);

  act(() => result.current.toggle(1));
  expect(result.current.has('1'), 'toggle selects by numeric id').toBe(true);
  expect(result.current.length).toBe(1);
  expect(result.current.indeterminate).toBe(true);

  act(() => result.current.toggle('1'));
  expect(result.current.has(1), 'toggle unselects by string id').toBe(false);
  expect(result.current.length).toBe(0);
  expect(result.current.indeterminate).toBe(false);

  act(() => result.current.toggle('3'));
  expect(result.current.has('3'), 'toggle ignores unavailable id').toBe(false);
  expect(result.current.length).toBe(0);

  act(() => result.current.toggleAll());
  expect(result.current.length, 'toggleAll selects all rows').toBe(2);
  expect(result.current.indeterminate).toBe(false);

  act(() => result.current.toggleAll());
  expect(result.current.length, 'toggleAll clears full selection').toBe(0);

  act(() => result.current.toggle('1'));
  act(() => result.current.toggleAll());
  expect(result.current.length, 'toggleAll clears partial selection').toBe(0);
  unmount();

  const dup = setup(['1', '1', '2']);
  act(() => dup.result.current.toggleAll());
  expect(
    dup.result.current.length,
    'duplicate available ids counted once',
  ).toBe(2);
  expect(dup.result.current.indeterminate).toBe(false);

  act(() => dup.result.current.toggle('1'));
  expect(dup.result.current.has('1')).toBe(false);
  expect(dup.result.current.length).toBe(1);
  expect(dup.result.current.indeterminate).toBe(true);
  dup.unmount();

  const empty = setup([]);
  act(() => empty.result.current.toggleAll());
  expect(empty.result.current.length, 'empty rows stay unselected').toBe(0);
  expect(empty.result.current.indeterminate).toBe(false);
  empty.unmount();
});

test('select deduplicates ids, ignores unavailable ids, and clears on empty list', () => {
  const { result } = setup(['1', '2']);

  act(() => result.current.select(['1', '1']));
  expect(result.current.length, 'duplicate ids counted once').toBe(1);
  expect(result.current.indeterminate).toBe(true);

  act(() => result.current.select(['1', '3']));
  expect(result.current.has('3'), 'unavailable id ignored').toBe(false);
  expect(result.current.length).toBe(1);
  expect(result.current.indeterminate).toBe(true);

  act(() => result.current.toggleAll());
  act(() => result.current.select([]));
  expect(result.current.length, 'empty list clears selection').toBe(0);
  expect(result.current.indeterminate).toBe(false);
});

test('preserves available selected rows across ids updates', () => {
  const { result, rerender, unmount } = setup(['1', '2', '3']);

  act(() => result.current.select(['1', '3']));
  rerender({ ids: ['2', '3', '4'] });

  expect(result.current.has('1'), 'removed id dropped').toBe(false);
  expect(result.current.has('3'), 'still-available id kept').toBe(true);
  expect(result.current.length).toBe(1);
  expect(result.current.indeterminate).toBe(true);
  unmount();

  const same = setup(['1', '2']);
  act(() => same.result.current.toggle('1'));
  same.rerender({ ids: ['1', '2'] });
  expect(
    same.result.current.has('1'),
    'selection kept on equal new array',
  ).toBe(true);
  same.unmount();
});
