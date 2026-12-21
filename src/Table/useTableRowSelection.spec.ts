import { act, renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';

import { useTableRowSelection } from './useTableRowSelection';

function setup(initialIds: string[]) {
  return renderHook(({ ids }) => useTableRowSelection(ids), {
    initialProps: { ids: initialIds },
  });
}

test('toggle selects and unselects a row', () => {
  const { result } = setup(['1', '2']);

  act(() => result.current.toggle(1));

  expect(result.current.has('1')).toBe(true);
  expect(result.current.length).toBe(1);
  expect(result.current.indeterminate).toBe(true);

  act(() => result.current.toggle('1'));

  expect(result.current.has(1)).toBe(false);
  expect(result.current.length).toBe(0);
  expect(result.current.indeterminate).toBe(false);
});

test('toggle ignores ids that are not available', () => {
  const { result } = setup(['1', '2']);

  act(() => result.current.toggle('3'));

  expect(result.current.has('3')).toBe(false);
  expect(result.current.length).toBe(0);
});

test('toggleAll selects all rows, then none', () => {
  const { result } = setup(['1', '2']);

  act(() => result.current.toggleAll());

  expect(result.current.length).toBe(2);
  expect(result.current.indeterminate).toBe(false);

  act(() => result.current.toggleAll());

  expect(result.current.length).toBe(0);
});

test('toggleAll clears a partial selection', () => {
  const { result } = setup(['1', '2']);

  act(() => result.current.toggle('1'));
  act(() => result.current.toggleAll());

  expect(result.current.length).toBe(0);
});

test('toggleAll counts duplicate available ids once', () => {
  const { result } = setup(['1', '1', '2']);

  act(() => result.current.toggleAll());

  expect(result.current.length).toBe(2);
  expect(result.current.indeterminate).toBe(false);

  act(() => result.current.toggle('1'));

  expect(result.current.has('1')).toBe(false);
  expect(result.current.length).toBe(1);
  expect(result.current.indeterminate).toBe(true);
});

test('select counts duplicate ids once', () => {
  const { result } = setup(['1', '2']);

  act(() => result.current.select(['1', '1']));

  expect(result.current.length).toBe(1);
  expect(result.current.indeterminate).toBe(true);
});

test('select ignores ids that are not available', () => {
  const { result } = setup(['1', '2']);

  act(() => result.current.select(['1', '3']));

  expect(result.current.has('3')).toBe(false);
  expect(result.current.length).toBe(1);
  expect(result.current.indeterminate).toBe(true);
});

test('select with an empty list clears the selection', () => {
  const { result } = setup(['1', '2']);

  act(() => result.current.toggleAll());
  act(() => result.current.select([]));

  expect(result.current.length).toBe(0);
  expect(result.current.indeterminate).toBe(false);
});

test('keeps selected rows that are still available when the ids change', () => {
  const { result, rerender } = setup(['1', '2', '3']);

  act(() => result.current.select(['1', '3']));
  rerender({ ids: ['2', '3', '4'] });

  expect(result.current.has('1')).toBe(false);
  expect(result.current.has('3')).toBe(true);
  expect(result.current.length).toBe(1);
  expect(result.current.indeterminate).toBe(true);
});

test('keeps the selection when the ids are equal but a new array', () => {
  const { result, rerender } = setup(['1', '2']);

  act(() => result.current.toggle('1'));
  rerender({ ids: ['1', '2'] });

  expect(result.current.has('1')).toBe(true);
});

test('has no selection and is not indeterminate without rows', () => {
  const { result } = setup([]);

  act(() => result.current.toggleAll());

  expect(result.current.length).toBe(0);
  expect(result.current.indeterminate).toBe(false);
});
