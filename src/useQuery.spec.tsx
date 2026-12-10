import { act, render, renderHook, waitFor } from '@testing-library/react';
import { useEffect, useLayoutEffect } from 'react';

import { hashKey, useMutation, useQuery } from './useQuery';

test('hashKey', () => {
  expect(hashKey([3, 2, 1])).not.toEqual(hashKey([1, 2, 3]));
  expect(hashKey({ a: 1, b: 2 })).toEqual('{"a":1,"b":2}');
  expect(hashKey({ a: 1, b: 2 })).toEqual(hashKey({ b: 2, a: 1 }));
  expect(hashKey([null])).not.toEqual(hashKey(['null']));
  expect(hashKey([undefined])).not.toEqual(hashKey(['undefined']));
  expect(hashKey([null])).not.toEqual(hashKey([undefined]));
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

test('useQuery ignores stale responses and keeps the last data while loading', async () => {
  const requests: Record<string, ReturnType<typeof deferred<string>>> = {
    a: deferred(),
    ab: deferred(),
    abc: deferred(),
  };
  // Ignores the abort signal, so old requests still resolve.
  const get = (query: string) => () => requests[query].promise;

  const { result, rerender } = renderHook(
    ({ query }) => useQuery(get(query), [query]),
    { initialProps: { query: 'a' } },
  );

  rerender({ query: 'ab' });
  await act(async () => requests.ab.resolve('results for ab'));
  expect(result.current.data).toBe('results for ab');

  // The old request finishes last. It must not overwrite the new data.
  await act(async () => requests.a.resolve('results for a'));
  rerender({ query: 'ab' });
  expect(result.current.data).toBe('results for ab');

  // While a newer request loads, the previous data stays visible.
  rerender({ query: 'abc' });
  expect(result.current.loading).toBe(true);
  expect(result.current.data).toBe('results for ab');

  await act(async () => requests.abc.resolve('results for abc'));
  expect(result.current.loading).toBe(false);
  expect(result.current.data).toBe('results for abc');
});

test('useQuery preserves equal references, supports null results, and refetches with a frozen clock', async () => {
  // Keeps the same object reference when refetched data is structurally equal.
  let user: { name: string } | null = { name: 'Ola' };
  const refCheck = renderHook(() =>
    useQuery(async () => (user ? { ...user } : null), []),
  );
  await waitFor(() =>
    expect(refCheck.result.current.data).toEqual({ name: 'Ola' }),
  );
  const first = refCheck.result.current.data;

  act(() => refCheck.result.current.refetch());
  await waitFor(() => expect(refCheck.result.current.loading).toBe(false));
  expect(refCheck.result.current.data).toBe(first);

  // Returns null when a request resolves with null.
  user = null;
  act(() => refCheck.result.current.refetch());
  await waitFor(() => expect(refCheck.result.current.data).toBeNull());
  refCheck.unmount();

  // Refetches every time even when performance.now() does not advance.
  const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
  onTestFinished(() => now.mockRestore());
  let calls = 0;
  const frozen = renderHook(() => useQuery(async () => ++calls, []));
  await waitFor(() => expect(frozen.result.current.data).toBe(1));

  act(() => frozen.result.current.refetch());
  await waitFor(() => expect(frozen.result.current.data).toBe(2));

  act(() => frozen.result.current.refetch());
  await waitFor(() => expect(frozen.result.current.data).toBe(3));
  frozen.unmount();
});

test('useMutation runs, resets, keeps stable handlers, retries with the latest closure, and leaves this unbound', async () => {
  const calls: Array<{ token: string; item: string }> = [];
  const { result, rerender, unmount } = renderHook(
    ({ token }) =>
      useMutation(async (item: string) => {
        calls.push({ token, item });
        if (token === 'expired') {
          throw new Error('Unauthorized');
        }
        return `${token}:${item}`;
      }),
    { initialProps: { token: 'v1' } },
  );
  expect(result.current.isPending).toBe(false);
  const initialMutate = result.current.mutate;
  const initialReset = result.current.reset;

  // Rerendering preserves handler identity and uses the latest closure.
  rerender({ token: 'v2' });
  expect(result.current.mutate).toBe(initialMutate);
  expect(result.current.reset).toBe(initialReset);

  let response: string | undefined;
  await act(async () => {
    response = await initialMutate('todo-1');
  });
  expect(response).toBe('v2:todo-1');
  expect(result.current.data).toBe('v2:todo-1');
  expect(result.current.isPending).toBe(false);

  // Reset clears data.
  act(() => result.current.reset());
  expect(result.current.data).toBeNull();

  // Errors are captured, and retrying after a prop update uses the new closure.
  rerender({ token: 'expired' });
  await act(async () => {
    await expect(result.current.mutate('Ola')).rejects.toThrow('Unauthorized');
  });
  expect(result.current.error).toBeInstanceOf(Error);
  expect(result.current.error?.message).toBe('Unauthorized');
  expect(result.current.data).toBeNull();
  expect(result.current.isPending).toBe(false);

  rerender({ token: 'valid' });
  await act(async () => {
    await expect(result.current.mutate('Ola')).resolves.toBe('valid:Ola');
  });
  expect(result.current.error).toBeNull();
  expect(result.current.data).toBe('valid:Ola');
  expect(calls).toEqual([
    { token: 'v2', item: 'todo-1' },
    { token: 'expired', item: 'Ola' },
    { token: 'valid', item: 'Ola' },
  ]);
  unmount();

  // Invokes the callback without binding the internal ref as `this`.
  const receivers: unknown[] = [];
  async function save(this: unknown, name: string) {
    receivers.push(this);
    return name;
  }
  const receiverHook = renderHook(() => useMutation(save));
  await act(async () => {
    await receiverHook.result.current.mutate('Ola');
  });
  expect(receivers).toEqual([undefined]);
  receiverHook.unmount();
});

test('useMutation updates the closure for the next call while a request is in flight', async () => {
  const first = deferred<string>();
  const calls: Array<{ userId: number; value: undefined }> = [];

  const { result, rerender } = renderHook(
    ({ userId }) =>
      useMutation(async (value: undefined) => {
        calls.push({ userId, value });
        if (userId === 1) {
          return first.promise;
        }
        return `user-${userId}`;
      }),
    { initialProps: { userId: 1 } },
  );

  let pendingPromise!: Promise<string>;
  act(() => {
    pendingPromise = result.current.mutate(undefined);
  });
  expect(result.current.isPending).toBe(true);

  rerender({ userId: 2 });

  await act(async () => {
    first.resolve('user-1');
    await expect(pendingPromise).resolves.toBe('user-1');
  });
  expect(result.current.data).toBe('user-1');
  expect(result.current.isPending).toBe(false);

  await act(async () => {
    await expect(result.current.mutate(undefined)).resolves.toBe('user-2');
  });
  expect(calls).toEqual([
    { userId: 1, value: undefined },
    { userId: 2, value: undefined },
  ]);
  expect(result.current.data).toBe('user-2');
});

test('useMutation updates the ref before child useEffect and useLayoutEffect run', async () => {
  for (const effectKind of ['effect', 'layoutEffect'] as const) {
    const seen: number[] = [];

    function Child({
      userId,
      run,
    }: {
      userId: number;
      run: (value: number) => Promise<number>;
    }) {
      const hook = effectKind === 'effect' ? useEffect : useLayoutEffect;
      hook(() => {
        if (userId > 1) {
          void run(userId);
        }
      }, [userId, run]);
      return null;
    }

    function Parent({ userId }: { userId: number }) {
      const mutation = useMutation(async (argUserId: number) => {
        seen.push(userId);
        return argUserId;
      });
      return <Child userId={userId} run={mutation.mutate} />;
    }

    const { rerender, unmount } = render(<Parent userId={1} />);
    await act(async () => {
      rerender(<Parent userId={2} />);
    });

    expect(seen, `child ${effectKind} saw stale closure`).toEqual([2]);
    unmount();
  }
});
