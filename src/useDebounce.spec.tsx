import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useDebounce } from './useDebounce';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function renderDebounce<T>(initialValue: T, initialDelay = 100) {
  return renderHook(({ value, delay }) => useDebounce<T>(value, delay), {
    initialProps: { value: initialValue, delay: initialDelay },
  });
}

describe('useDebounce', () => {
  it('returns the first value at once', () => {
    const { result } = renderDebounce('a');

    expect(result.current).toBe('a');
  });

  it('returns the first value in the server HTML', () => {
    function Value() {
      return <span>{useDebounce('a', 100)}</span>;
    }

    expect(renderToString(<Value />)).toBe('<span>a</span>');
  });

  it('updates when the value has stayed the same for the delay', () => {
    const { result, rerender } = renderDebounce('a');

    rerender({ value: 'b', delay: 100 });
    advance(99);

    expect(result.current).toBe('a');

    advance(1);

    expect(result.current).toBe('b');
  });

  it('waits again after each change, and gives the last value', () => {
    const { result, rerender } = renderDebounce('a');

    rerender({ value: 'ab', delay: 100 });
    advance(80);
    rerender({ value: 'abc', delay: 100 });
    advance(80);
    rerender({ value: 'abcd', delay: 100 });
    advance(99);

    expect(result.current).toBe('a');

    advance(1);

    expect(result.current).toBe('abcd');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps the value when it changes back before the delay', () => {
    const { result, rerender } = renderDebounce('a');

    rerender({ value: 'b', delay: 100 });
    advance(50);
    rerender({ value: 'a', delay: 100 });

    expect(vi.getTimerCount()).toBe(0);

    advance(100);

    expect(result.current).toBe('a');
  });

  it.each([NaN, -0])('does not wait when %s is the same value', (value) => {
    const { rerender } = renderDebounce(value);

    rerender({ value, delay: 100 });

    expect(vi.getTimerCount()).toBe(0);
  });

  it('waits the full new delay when the delay changes during a wait', () => {
    const { result, rerender } = renderDebounce('a');

    rerender({ value: 'b', delay: 100 });
    advance(50);
    rerender({ value: 'b', delay: 200 });
    advance(199);

    expect(result.current).toBe('a');

    advance(1);

    expect(result.current).toBe('b');
  });

  it.each([0, -1, -0])(
    'updates on the next timer when the delay is %s',
    (delay) => {
      const { result, rerender } = renderDebounce('a', delay);

      rerender({ value: 'b', delay });

      expect(result.current).toBe('a');

      advance(0);

      expect(result.current).toBe('b');
    },
  );

  it.each([Infinity, -Infinity, NaN])(
    'keeps the value when the delay is %s',
    (delay) => {
      const { result, rerender } = renderDebounce('a', delay);

      rerender({ value: 'b', delay });
      advance(1000);

      expect(result.current).toBe('a');
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  it('updates when an infinite delay becomes finite', () => {
    const { result, rerender } = renderDebounce('a', Infinity);

    rerender({ value: 'b', delay: Infinity });
    rerender({ value: 'b', delay: 100 });
    advance(100);

    expect(result.current).toBe('b');
  });

  it.each([2 ** 31, 2 ** 32 + 5])(
    'waits the full delay when it is longer than setTimeout allows (%s)',
    (delay) => {
      const { result, rerender } = renderDebounce('a', delay);

      rerender({ value: 'b', delay });
      advance(1);

      expect(result.current).toBe('a');

      advance(delay - 2);

      expect(result.current).toBe('a');

      advance(1);

      expect(result.current).toBe('b');
    },
  );

  it('clears the timer on unmount', () => {
    const { rerender, unmount } = renderDebounce('a');

    rerender({ value: 'b', delay: 100 });

    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears the timer of a long delay on unmount', () => {
    const delay = 2 ** 32;
    const { rerender, unmount } = renderDebounce('a', delay);

    rerender({ value: 'b', delay });
    // The first timer has fired and set the next one.
    advance(2 ** 31 - 1);
    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not wait again when it renders with the same object', () => {
    const first = { title: 'a' };
    const draft = { title: 'ab' };
    const { result, rerender } = renderDebounce(first);

    rerender({ value: draft, delay: 100 });
    advance(50);
    rerender({ value: draft, delay: 100 });
    advance(50);

    expect(result.current).toBe(draft);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps a function value without calling it', () => {
    const first = vi.fn(() => 'first result');
    const second = vi.fn(() => 'second result');
    const { result, rerender } = renderDebounce<() => string>(first);

    expect(result.current).toBe(first);

    rerender({ value: second, delay: 100 });
    advance(100);

    expect(result.current).toBe(second);
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
  });

  it('gives the typed text once the user stops typing, in StrictMode', async () => {
    // userEvent waits between keys, so the clock must also move by itself.
    // The long delay keeps that from ending the wait during typing.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const seen: string[] = [];

    function Search() {
      const [query, setQuery] = useState('');
      const debounced = useDebounce(query, 10_000);
      seen.push(debounced);
      return (
        <>
          <input
            aria-label="Search"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
          />
          <output>{debounced}</output>
        </>
      );
    }

    render(
      <StrictMode>
        <Search />
      </StrictMode>,
    );

    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'cat');

    expect(screen.getByRole('status')).toHaveTextContent('');

    advance(10_000);

    expect(screen.getByRole('status')).toHaveTextContent('cat');
    expect(new Set(seen)).toEqual(new Set(['', 'cat']));
  });
});
