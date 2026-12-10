import { act, renderHook } from '@testing-library/react';

import { usePrevious, useToggle } from '.';

import { useBoolean } from './useBoolean';
import { useCounter } from './useCounter';
import { useCycle } from './useCycle';

describe('useBoolean', () => {
  test('defaults to false and supports enable, disable, and toggle', () => {
    const first = renderHook(() => useBoolean());
    expect(first.result.current.value).toBe(false);

    act(() => first.result.current.enable());
    expect(first.result.current.value).toBe(true);

    act(() => first.result.current.disable());
    expect(first.result.current.value).toBe(false);
    first.unmount();

    const second = renderHook(() => useBoolean(true));
    expect(second.result.current.value).toBe(true);

    act(() => second.result.current.toggle());
    expect(second.result.current.value).toBe(false);

    act(() => second.result.current.toggle());
    expect(second.result.current.value).toBe(true);
    second.unmount();
  });
});

describe('useCounter', () => {
  test('defaults to 0 and supports increase and decrease', () => {
    const def = renderHook(() => useCounter());
    expect(def.result.current.value).toBe(0);
    def.unmount();

    const inc = renderHook(() => useCounter(1));
    act(() => inc.result.current.increase());
    inc.rerender();
    expect(inc.result.current.value).toBe(2);
    inc.unmount();

    const dec = renderHook(() => useCounter(2));
    act(() => dec.result.current.decrease());
    dec.rerender();
    expect(dec.result.current.value).toBe(1);
    dec.unmount();
  });
});

describe('useCycle', () => {
  test('cycles through values and handles empty or shrinking lists', () => {
    const basic = renderHook(() => useCycle(['a', 'b', 'c']));
    expect(basic.result.current.value).toBe('a');
    act(() => basic.result.current.next());
    expect(basic.result.current.value).toBe('b');
    act(() => basic.result.current.next());
    expect(basic.result.current.value).toBe('c');
    act(() => basic.result.current.next());
    expect(basic.result.current.value).toBe('a');
    basic.unmount();

    // next on an empty list still works when items arrive
    const empty = renderHook(
      (props: { values: string[] }) => useCycle(props.values),
      { initialProps: { values: [] as string[] } },
    );
    expect(empty.result.current.value).toBeUndefined();
    act(() => empty.result.current.next());
    expect(empty.result.current.value).toBeUndefined();
    empty.rerender({ values: ['a', 'b'] });
    expect(empty.result.current.value).toBe('a');
    act(() => empty.result.current.next());
    expect(empty.result.current.value).toBe('b');
    empty.unmount();

    // wraps around when the list gets shorter
    const shrinking = renderHook(
      (props: { values: string[] }) => useCycle(props.values),
      { initialProps: { values: ['a', 'b', 'c'] } },
    );
    act(() => shrinking.result.current.next());
    act(() => shrinking.result.current.next());
    expect(shrinking.result.current.value).toBe('c');
    shrinking.rerender({ values: ['a', 'b'] });
    expect(shrinking.result.current.value).toBe('a');
    act(() => shrinking.result.current.next());
    expect(shrinking.result.current.value).toBe('b');
    shrinking.unmount();
  });
});

describe('usePrevious', () => {
  test('returns the value from the previous render', () => {
    const { result, rerender } = renderHook<
      number | undefined,
      { value: number }
    >((props) => usePrevious(props.value), { initialProps: { value: 0 } });

    expect(result.current).toBeUndefined();

    rerender({ value: 1 });
    expect(result.current).toBe(0);

    rerender({ value: 2 });
    expect(result.current).toBe(1);
  });
});

describe('useToggle', () => {
  test('toggles and accepts an explicit boolean value', () => {
    const { result } = renderHook(() => useToggle());
    expect(result.current[0]).toBe(false);

    act(() => result.current[1]());
    expect(result.current[0]).toBe(true);

    act(() => result.current[1](true));
    expect(result.current[0]).toBe(true);
  });
});
