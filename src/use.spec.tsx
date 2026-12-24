import { act, renderHook } from '@testing-library/react';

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
    const { result } = renderHook(() => useBoolean());
    act(() => {
      result.current.enable();
    });

    expect(result.current.value).toEqual(true);

    act(() => {
      result.current.disable();
    });

    expect(result.current.value).toEqual(false);
  });

  test('toggle', () => {
    const { result } = renderHook(() => useBoolean(true));
    act(() => {
      result.current.toggle();
    });

    expect(result.current.value).toEqual(false);

    act(() => {
      result.current.toggle();
    });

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
    act(() => {
      result.current.increase();
    });
    rerender();

    expect(result.current.value).toEqual(2);
  });

  test('decrease', () => {
    const { result, rerender } = renderHook(() => useCounter(2));
    act(() => {
      result.current.decrease();
    });
    rerender();

    expect(result.current.value).toEqual(1);
  });

  test('reset calls a lazy initializer with no arguments', () => {
    const init = vi.fn((value = 10) => value);
    const { result } = renderHook(() => useCounter(init));

    expect(result.current.value).toBe(10);

    act(() => {
      result.current.increase();
    });

    expect(result.current.value).toBe(11);

    act(() => {
      result.current.reset();
    });

    expect(result.current.value).toBe(10);
    expect(init).toHaveBeenLastCalledWith();
  });
});

describe('useCycle', () => {
  test('default', () => {
    const { result } = renderHook(() => useCycle(['a', 'b', 'c']));

    expect(result.current.value).toEqual('a');

    act(() => {
      result.current.next();
    });

    expect(result.current.value).toEqual('b');

    act(() => {
      result.current.next();
    });

    expect(result.current.value).toEqual('c');

    act(() => {
      result.current.next();
    });

    expect(result.current.value).toEqual('a');
  });

  test('next on an empty list still works when items arrive', () => {
    const { result, rerender } = renderHook(
      (props: { values: string[] }) => useCycle(props.values),
      { initialProps: { values: [] as string[] } },
    );

    expect(result.current.value).toEqual(undefined);

    act(() => {
      result.current.next();
    });

    expect(result.current.value).toEqual(undefined);

    rerender({ values: ['a', 'b'] });

    expect(result.current.value).toEqual('a');

    act(() => {
      result.current.next();
    });

    expect(result.current.value).toEqual('b');
  });

  test('wraps around when the list gets shorter', () => {
    const { result, rerender } = renderHook(
      (props: { values: string[] }) => useCycle(props.values),
      { initialProps: { values: ['a', 'b', 'c'] } },
    );

    act(() => {
      result.current.next();
    });
    act(() => {
      result.current.next();
    });

    expect(result.current.value).toEqual('c');

    rerender({ values: ['a', 'b'] });

    expect(result.current.value).toEqual('a');

    act(() => {
      result.current.next();
    });

    expect(result.current.value).toEqual('b');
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
    const { result } = renderHook(() => useToggle());

    expect(result.current[0]).toEqual(false);

    act(() => {
      result.current[1]();
    });

    expect(result.current[0]).toEqual(true);

    act(() => {
      result.current[1](true);
    });

    expect(result.current[0]).toEqual(true);
  });
});
