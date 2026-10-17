import { act, renderHook, waitFor } from '@testing-library/react';

import { hashKey, useQuery } from './useQuery';

test('hashKey', () => {
  expect(hashKey([3, 2, 1])).not.toEqual(hashKey([1, 2, 3]));
  expect(hashKey({ a: 1, b: 2 })).toEqual('{"a":1,"b":2}');
  expect(hashKey({ a: 1, b: 2 })).toEqual(hashKey({ b: 2, a: 1 }));
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

test('useQuery returns the data from the latest request', async () => {
  const requests: Record<string, ReturnType<typeof deferred<string>>> = {
    a: deferred(),
    ab: deferred(),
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
});

test('useQuery keeps the last data while a new request loads', async () => {
  const { result, rerender } = renderHook(
    ({ id }) => useQuery(async () => ({ id }), [id]),
    { initialProps: { id: 1 } },
  );
  await waitFor(() => expect(result.current.data).toEqual({ id: 1 }));

  rerender({ id: 2 });
  expect(result.current.loading).toBe(true);
  expect(result.current.data).toEqual({ id: 1 });

  await waitFor(() => expect(result.current.data).toEqual({ id: 2 }));
});

test('useQuery keeps the same object when the data is equal', async () => {
  const { result } = renderHook(() =>
    useQuery(async () => ({ name: 'Ola' }), []),
  );
  await waitFor(() => expect(result.current.data).toEqual({ name: 'Ola' }));
  const first = result.current.data;

  act(() => result.current.refetch());
  await waitFor(() => expect(result.current.loading).toBe(false));

  expect(result.current.data).toBe(first);
});

test('useQuery returns null when a request resolves with null', async () => {
  let user: { name: string } | null = { name: 'Kari' };
  const { result } = renderHook(() => useQuery(async () => user, []));
  await waitFor(() => expect(result.current.data).toEqual({ name: 'Kari' }));

  user = null;
  act(() => result.current.refetch());

  await waitFor(() => expect(result.current.data).toBeNull());
});
