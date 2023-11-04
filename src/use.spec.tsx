import { renderHook } from '@testing-library/react';

import { usePrevious, useToggle } from '.';
import { useBoolean } from './useBoolean';
import { useCounter } from './useCounter';
import { useCycle } from './useCycle';

describe('useBoolean', () => {
  test('false by default', () => {
    const { result } = renderHook(() => useBoolean());
    expect(result.current.value).toEqual(false);
  });

  test('enable and disable', () => {
    const { result, rerender } = renderHook(() => useBoolean());
    result.current.enable();
    rerender();

    expect(result.current.value).toEqual(true);

    result.current.disable();
    rerender();

    expect(result.current.value).toEqual(false);
  });

  test('toggle', () => {
    const { result, rerender } = renderHook(() => useBoolean(true));
    result.current.toggle();
    rerender();

    expect(result.current.value).toEqual(false);

    result.current.toggle();
    rerender();

    expect(result.current.value).toEqual(true);
  });
});

describe('useCounter', () => {
  test('default', () => {
    const { result } = renderHook(() => useCounter());
    expect(result.current.value).toEqual(0);
  });

  test('increase', () => {
    const { result, rerender } = renderHook(() => useCounter(1));
    result.current.increase();
    rerender();
    expect(result.current.value).toEqual(2);
  });

  test('decrease', () => {
    const { result, rerender } = renderHook(() => useCounter(2));
    result.current.decrease();
    rerender();
    expect(result.current.value).toEqual(1);
  });
});

describe('useCycle', () => {
  test('default', () => {
    const { result, rerender } = renderHook(() => useCycle(['a', 'b', 'c']));
    expect(result.current.value).toEqual('a');

    result.current.next();
    rerender();
    expect(result.current.value).toEqual('b');

    result.current.next();
    rerender();
    expect(result.current.value).toEqual('c');

    result.current.next();
    rerender();
    expect(result.current.value).toEqual('a');
  });
});

describe('usePrevious', () => {
  test('default', () => {
    const { result, rerender } = renderHook<
      number | undefined,
      { value: number }
    >((props) => usePrevious(props.value), { initialProps: { value: 0 } });

    expect(result.current).toEqual(undefined);

    rerender({ value: 1 });
    expect(result.current).toEqual(0);

    rerender({ value: 2 });
    expect(result.current).toEqual(1);
  });
});

describe('useToggle', () => {
  test('default', () => {
    const { result, rerender } = renderHook(() => useToggle());
    expect(result.current[0]).toEqual(false);
    result.current[1]();
    rerender();
    expect(result.current[0]).toEqual(true);

    result.current[1](true);
    rerender();
    expect(result.current[0]).toEqual(true);
  });
});
