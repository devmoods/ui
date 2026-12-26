import { File as Download } from 'node:buffer';
import { runInNewContext } from 'node:vm';

import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  Activity,
  StrictMode,
  useEffect,
  useLayoutEffect,
  useState,
} from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { hashKey, useMutation, useQuery } from './useQuery';

test('hashKey', () => {
  expect(hashKey([3, 2, 1])).not.toEqual(hashKey([1, 2, 3]));
  expect(hashKey({ a: 1, b: 2 })).toEqual('{"a":1,"b":2}');
  expect(hashKey({ a: 1, b: 2 })).toEqual(hashKey({ b: 2, a: 1 }));
  // A Date is not its ISO string, and an invalid Date is not null.
  expect(hashKey([new Date(0)])).not.toEqual(
    hashKey(['1970-01-01T00:00:00.000Z']),
  );
  expect(hashKey([new Date(NaN)])).not.toEqual(hashKey([null]));
  expect(hashKey([new Date(0)])).toEqual(hashKey([new Date(0)]));
  expect(hashKey([new Date(0)])).not.toEqual(hashKey([new Date(1)]));
  expect(hashKey([{ [Symbol.toStringTag]: 'Date' }])).toEqual('[{}]');
  expect(hashKey([null])).not.toEqual(hashKey(['null']));
  expect(hashKey([undefined])).not.toEqual(hashKey(['undefined']));
  expect(hashKey([null])).not.toEqual(hashKey([undefined]));
  expect(hashKey([new Set([1])])).not.toEqual(hashKey([new Set([2])]));
  expect(hashKey([new Set([1])])).not.toEqual(hashKey([[1]]));
  expect(hashKey([new Map([['a', 1]])])).not.toEqual(
    hashKey([new Map([['a', 2]])]),
  );
  expect(hashKey([/abc/i])).not.toEqual(hashKey([/abc/g]));
  expect(hashKey([new URL('https://a.test')])).not.toEqual(
    hashKey([new URL('https://b.test')]),
  );
  expect(hashKey([new URL('https://a.test')])).not.toEqual(
    hashKey(['https://a.test/']),
  );
  // Cross-realm built-ins fail instanceof, so hashKey inspects their tag.
  expect(hashKey([runInNewContext('new Set([1])')])).toEqual(
    hashKey([new Set([1])]),
  );
  expect(hashKey([runInNewContext('new Set([1])')])).not.toEqual(
    hashKey([runInNewContext('new Set([2])')]),
  );
  expect(hashKey([runInNewContext('new Map([["a", 1]])')])).toEqual(
    hashKey([new Map([['a', 1]])]),
  );
  expect(hashKey([runInNewContext('/abc/i')])).toEqual(hashKey([/abc/i]));
  // Plain objects with custom Symbol.toStringTag fall back to field hashing.
  expect(hashKey([{ [Symbol.toStringTag]: 'File', id: 1 }])).not.toEqual(
    hashKey([{ [Symbol.toStringTag]: 'File', id: 2 }]),
  );
  expect(
    hashKey([{ [Symbol.toStringTag]: 'URLSearchParams', toString: 'nope' }]),
  ).toBe('[{"toString":"nope"}]');
  expect(
    hashKey([{ [Symbol.toStringTag]: 'RegExp', source: 'a', flags: 'i' }]),
  ).not.toEqual(
    hashKey([{ [Symbol.toStringTag]: 'RegExp', source: 'b', flags: 'i' }]),
  );
  expect(
    hashKey([
      {
        [Symbol.toStringTag]: 'URLSearchParams',
        entries: () => [],
        id: 1,
      },
    ]),
  ).not.toEqual(
    hashKey([
      {
        [Symbol.toStringTag]: 'URLSearchParams',
        entries: () => [],
        id: 2,
      },
    ]),
  );
  expect(hashKey([NaN])).not.toEqual(hashKey([null]));
  expect(hashKey([Infinity])).not.toEqual(hashKey([-Infinity]));
  expect(hashKey([Infinity])).not.toEqual(hashKey([null]));
  expect(hashKey([NaN])).not.toEqual(hashKey(['\0NaN']));
});

test('hashKey reads a BigInt', () => {
  expect(hashKey([1n, { id: 2n }])).toEqual(hashKey([1n, { id: 2n }]));
  expect(hashKey([1n])).not.toEqual(hashKey([2n]));
  expect(hashKey([1n])).not.toEqual(hashKey([1]));
  expect(hashKey([1n])).not.toEqual(hashKey(['1']));
});

test('hashKey compares search params, headers and form data by value', () => {
  expect(hashKey([new URLSearchParams('q=a')])).toEqual(
    hashKey([new URLSearchParams('q=a')]),
  );
  expect(hashKey([new URLSearchParams('q=a')])).not.toEqual(
    hashKey([new URLSearchParams('q=b')]),
  );
  expect(hashKey([new URLSearchParams('q=a')])).not.toEqual(hashKey(['q=a']));
  expect(hashKey([new Headers({ a: '1' })])).toEqual(
    hashKey([new Headers({ a: '1' })]),
  );
  expect(hashKey([new Headers({ a: '1' })])).not.toEqual(
    hashKey([new Headers({ a: '2' })]),
  );

  const form = (value: string) => {
    const data = new FormData();
    data.set('name', value);
    return data;
  };

  expect(hashKey([form('a')])).toEqual(hashKey([form('a')]));
  expect(hashKey([form('a')])).not.toEqual(hashKey([form('b')]));
});

test('hashKey compares class instances by what can be read of them', () => {
  class Filter {
    constructor(readonly query: string) {}
  }

  // Own fields are compared by value, so an instance made while rendering
  // does not run the query again on each render.
  expect(hashKey([new Filter('a')])).toEqual(hashKey([new Filter('a')]));
  expect(hashKey([new Filter('a')])).not.toEqual(hashKey([new Filter('b')]));

  // A File or Blob by what it holds, an object with its own toString by
  // that text.
  const file = (name: string) => new File(['a'], name, { lastModified: 1 });

  expect(hashKey([file('a.txt')])).toEqual(hashKey([file('a.txt')]));
  expect(hashKey([file('a.txt')])).not.toEqual(hashKey([file('b.txt')]));
  expect(hashKey([new Blob(['a'])])).not.toEqual(hashKey([new Blob(['ab'])]));
  expect(hashKey([new Intl.Locale('nb')])).toEqual(
    hashKey([new Intl.Locale('nb')]),
  );
  expect(hashKey([new Intl.Locale('nb')])).not.toEqual(
    hashKey([new Intl.Locale('en')]),
  );

  // Others, like a class with only #private fields, by their class: the
  // same key on each render, also when made while rendering.
  class Secret {
    #value: string;
    constructor(value: string) {
      this.#value = value;
    }

    get value() {
      return this.#value;
    }
  }

  expect(hashKey([new Secret('a')])).toEqual(hashKey([new Secret('a')]));
  expect(hashKey([new Secret('a')])).not.toEqual(hashKey([{}]));

  // Plain objects, also with no prototype, are still compared by value.
  const bare = Object.assign(Object.create(null), { a: 1 });

  expect(hashKey([bare])).toEqual(hashKey([{ a: 1 }]));
});

test('useQuery with a class instance made while rendering runs once', async () => {
  class Filter {
    constructor(readonly query: string) {}
  }
  const get = vi.fn(async (filter: Filter) => `results for ${filter.query}`);
  const { result, rerender } = renderHook(
    ({ query }) => {
      const filter = new Filter(query);
      return useQuery(() => get(filter), [filter]);
    },
    { initialProps: { query: 'a' } },
  );
  await waitFor(() => expect(result.current.data).toBe('results for a'));
  rerender({ query: 'a' });

  expect(get).toHaveBeenCalledTimes(1);

  rerender({ query: 'b' });
  await waitFor(() => expect(result.current.data).toBe('results for b'));

  expect(get).toHaveBeenCalledTimes(2);
});

test('useQuery runs again when the search params change', async () => {
  const get = vi.fn(async (query: string) => `results for ${query}`);
  const { rerender } = renderHook(
    ({ params }) => useQuery(() => get(params.toString()), [params]),
    { initialProps: { params: new URLSearchParams('q=a') } },
  );
  await waitFor(() => expect(get).toHaveBeenCalledTimes(1));

  rerender({ params: new URLSearchParams('q=a') });
  rerender({ params: new URLSearchParams('q=b') });
  await waitFor(() => expect(get).toHaveBeenCalledTimes(2));

  expect(get).toHaveBeenLastCalledWith('q=b');
});

test('useQuery reads the values of an input list with its own toJSON', async () => {
  const { result, rerender } = renderHook(
    ({ id }) => {
      const inputs = Object.assign([id], { toJSON: () => ['redacted'] });
      return useQuery(async () => ({ id }), inputs);
    },
    { initialProps: { id: 1 } },
  );
  await waitFor(() => expect(result.current.data).toEqual({ id: 1 }));

  rerender({ id: 2 });

  await waitFor(() => expect(result.current.data).toEqual({ id: 2 }));
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((r, fail) => {
    resolve = r;
    reject = fail;
  });
  return { promise, resolve, reject };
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

test('useQuery with keepData false has no data from other inputs', async () => {
  const requests: Record<string, ReturnType<typeof deferred<string>>> = {
    kari: deferred(),
    ola: deferred(),
  };
  const seen: [string, string | null, boolean][] = [];
  const { result, rerender } = renderHook(
    ({ id }) => {
      const query = useQuery(() => requests[id].promise, [id], {
        keepData: false,
      });
      seen.push([id, query.data, query.loading]);
      return query;
    },
    { initialProps: { id: 'kari' } },
  );
  await act(async () => requests.kari.resolve('Kari'));

  expect(result.current.data).toBe('Kari');

  // The old data is gone in the very render that has the new inputs.
  seen.length = 0;
  rerender({ id: 'ola' });

  expect(seen[0]).toEqual(['ola', null, true]);
  expect(seen).not.toContainEqual(['ola', 'Kari', expect.anything()]);

  await act(async () => requests.ola.resolve('Ola'));

  expect(result.current.data).toBe('Ola');
  expect(result.current.loading).toBe(false);
});

test('useQuery with keepData false takes the new record when both look equal', async () => {
  // The equality check compares these by their text, not by their id.
  class Account {
    constructor(readonly id: number) {}

    toString() {
      return 'Checking';
    }
  }
  const { result, rerender } = renderHook(
    ({ id }) =>
      useQuery(async () => new Account(id), [id], { keepData: false }),
    { initialProps: { id: 1 } },
  );
  await waitFor(() => expect(result.current.data?.id).toBe(1));

  rerender({ id: 2 });
  await waitFor(() => expect(result.current.loading).toBe(false));

  expect(result.current.data?.id).toBe(2);
});

test('useQuery with keepData false keeps the same object when a refetch is equal', async () => {
  const { result } = renderHook(() =>
    useQuery(async () => ({ name: 'Ola' }), [1], { keepData: false }),
  );
  await waitFor(() => expect(result.current.data).toEqual({ name: 'Ola' }));
  const first = result.current.data;

  act(() => result.current.refetch());
  await waitFor(() => expect(result.current.resolvedCount).toBe(2));

  expect(result.current.data).toBe(first);
});

test('useQuery with keepData false has no old data next to an error', async () => {
  let down = [2];
  const { result, rerender } = renderHook(
    ({ id }) =>
      useQuery(
        async () => {
          if (down.includes(id)) {
            throw new Error('Down');
          }
          return { id };
        },
        [id],
        { keepData: false },
      ),
    { initialProps: { id: 1 } },
  );
  await waitFor(() => expect(result.current.data).toEqual({ id: 1 }));

  rerender({ id: 2 });
  await waitFor(() => expect(result.current.error?.message).toBe('Down'));

  expect(result.current.data).toBeNull();

  // Back on the inputs the data came from, it is right again, also when
  // the new request for them fails.
  down = [1, 2];
  rerender({ id: 1 });

  expect(result.current.data).toEqual({ id: 1 });
  expect(result.current.loading).toBe(true);

  await waitFor(() => expect(result.current.error?.message).toBe('Down'));

  expect(result.current.data).toEqual({ id: 1 });
});

test('useQuery with keepData false keeps the data on refetch and equal inputs', async () => {
  const requests: ReturnType<typeof deferred<string>>[] = [];
  const get = () => {
    const request = deferred<string>();
    requests.push(request);
    return request.promise;
  };
  const { result, rerender } = renderHook(() =>
    // A new object on each render, with the same value.
    useQuery(get, [{ id: 1 }], { keepData: false }),
  );
  await act(async () => requests[0].resolve('first'));

  rerender();

  expect(requests).toHaveLength(1);
  expect(result.current.data).toBe('first');

  act(() => result.current.refetch());

  expect(result.current.loading).toBe(true);
  expect(result.current.data).toBe('first');

  await act(async () => requests[1].reject(new Error('Down')));

  expect(result.current.error?.message).toBe('Down');
  expect(result.current.data).toBe('first');
});

test('useQuery with keepData false hides an answer that comes as the inputs change', async () => {
  const requests: Record<string, ReturnType<typeof deferred<string>>> = {
    kari: deferred(),
    ola: deferred(),
  };
  const seen: [string, string | null][] = [];
  let open!: (id: string) => void;

  function Customer() {
    const [id, setId] = useState('kari');
    const { data } = useQuery(() => requests[id].promise, [id], {
      keepData: false,
    });
    open = setId;
    seen.push([id, data]);
    return <p>{data ?? 'Nothing'}</p>;
  }

  render(<Customer />);

  // Both land in one render: the answer for Kari, and the change to Ola.
  await act(async () => {
    requests.kari.resolve('Kari');
    await new Promise((resolve) => setTimeout(resolve));
    open('ola');
  });

  expect(screen.getByText('Nothing')).toBeVisible();
  expect(seen).not.toContainEqual(['ola', 'Kari']);

  await act(async () => requests.ola.resolve('Ola'));

  expect(screen.getByText('Ola')).toBeVisible();
});

test('useQuery replaces a download even when the file metadata is unchanged', async () => {
  const file = (text: string) =>
    new Download([text], 'report.csv', { lastModified: 0 });
  let report = file('one');
  const { result } = renderHook(() =>
    useQuery(async () => ({ files: [report] }), []),
  );
  await waitFor(() => expect(result.current.data?.files[0]).toBe(report));

  report = file('two');
  act(() => result.current.refetch());
  await waitFor(() => expect(result.current.resolvedCount).toBe(2));

  expect(await result.current.data?.files[0].text()).toBe('two');
});

test('useQuery returns the new bytes after switching records', async () => {
  const { result, rerender } = renderHook(
    (id) => useQuery(async () => new Uint8Array([id]).buffer, [id]),
    { initialProps: 1 },
  );
  await waitFor(() => expect(result.current.resolvedCount).toBe(1));

  rerender(2);
  await waitFor(() => expect(result.current.resolvedCount).toBe(2));

  expect(new Uint8Array(result.current.data!)[0]).toBe(2);
});

test('useQuery checks downloads inside maps and arrays', async () => {
  let bytes = new Uint8Array([1]).buffer;
  const { result } = renderHook(() =>
    useQuery(async () => new Map([['files', [{ bytes }]]]), []),
  );
  await waitFor(() => expect(result.current.resolvedCount).toBe(1));

  bytes = new Uint8Array([2]).buffer;
  act(() => result.current.refetch());
  await waitFor(() => expect(result.current.resolvedCount).toBe(2));

  expect(result.current.data?.get('files')?.[0].bytes).toBe(bytes);
});

test('useQuery does not walk the result again when a cache returns the same object', async () => {
  const read = vi.fn(() => 'Ola');
  const cached = {
    get name() {
      return read();
    },
  };
  const { result } = renderHook(() => useQuery(async () => cached, []));
  await waitFor(() => expect(result.current.resolvedCount).toBe(1));

  act(() => result.current.refetch());
  await waitFor(() => expect(result.current.resolvedCount).toBe(2));

  expect(read).not.toHaveBeenCalled();
  expect(result.current.data).toBe(cached);
});

test('useQuery skips identical branches inside new results', async () => {
  const read = vi.fn(() => 'Ola');
  const cached = {
    get name() {
      return read();
    },
  };
  let file = new Blob(['one']);
  const { result } = renderHook(() =>
    useQuery(async () => ({ user: cached, files: new Map([[1, [file]]]) }), []),
  );
  await waitFor(() => expect(result.current.resolvedCount).toBe(1));
  const first = result.current.data;

  act(() => result.current.refetch());
  await waitFor(() => expect(result.current.resolvedCount).toBe(2));

  expect(read).not.toHaveBeenCalled();
  expect(result.current.data).toBe(first);

  file = new Blob(['two']);
  act(() => result.current.refetch());
  await waitFor(() => expect(result.current.resolvedCount).toBe(3));

  expect(result.current.data?.files.get(1)?.[0]).toBe(file);
  expect(read).not.toHaveBeenCalled();
});

test.each(['toString', 'valueOf'])(
  'useQuery does not read lazy fields after comparison by %s',
  async (method) => {
    const read = vi.fn(() => {
      throw new Error('photo not loaded');
    });

    const record = () => ({
      id: 3,
      [method]() {
        return 'User 3';
      },
      get photo() {
        return read();
      },
    });

    let user = record();
    const { result } = renderHook(() => useQuery(async () => user, []));
    await waitFor(() => expect(result.current.resolvedCount).toBe(1));

    user = record();
    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.resolvedCount).toBe(2));

    expect(read).not.toHaveBeenCalled();
    expect(result.current.data).toBe(user);
  },
);

test('useQuery does not call a lazy type tag to check for downloads', async () => {
  const read = vi.fn(() => {
    throw new Error('type not loaded');
  });

  class RecordWithTag {
    get [Symbol.toStringTag]() {
      return read();
    }

    toString() {
      return 'User 3';
    }
  }

  const { result } = renderHook(() =>
    useQuery(async () => new RecordWithTag(), []),
  );
  await waitFor(() => expect(result.current.resolvedCount).toBe(1));
  const first = result.current.data;

  act(() => result.current.refetch());
  await waitFor(() => expect(result.current.resolvedCount).toBe(2));

  // Passing the record to the matcher would read the tag in the test.
  expect(Object.is(result.current.data, first)).toBe(false);
  expect(read).not.toHaveBeenCalled();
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

test('useQuery refetches every time, even when the clock does not move', async () => {
  // Browsers round performance.now(), and fake timers freeze it.
  const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
  onTestFinished(() => now.mockRestore());
  let calls = 0;
  const { result } = renderHook(() => useQuery(async () => ++calls, []));
  await waitFor(() => expect(result.current.data).toBe(1));

  act(() => result.current.refetch());
  await waitFor(() => expect(result.current.data).toBe(2));

  act(() => result.current.refetch());
  await waitFor(() => expect(result.current.data).toBe(3));
});

test('useQuery is loading from the first render, on the server too', async () => {
  const request = deferred<string>();
  const seen: [boolean, string | null][] = [];
  function Results({ query }: { query: string }) {
    const { data, loading } = useQuery(() => request.promise, [query]);
    seen.push([loading, data]);
    return <p>{loading ? 'Loading' : data}</p>;
  }

  expect(renderToString(<Results query="a" />)).toBe('<p>Loading</p>');

  // The browser renders the same, so hydration has nothing to fix.
  const container = document.createElement('div');
  container.innerHTML = '<p>Loading</p>';
  const onRecoverableError = vi.fn();
  seen.length = 0;
  const root = await act(async () =>
    hydrateRoot(container, <Results query="a" />, { onRecoverableError }),
  );

  expect(seen[0]).toEqual([true, null]);
  expect(onRecoverableError).not.toHaveBeenCalled();

  await act(async () => request.resolve('results'));

  expect(container).toHaveTextContent('results');
  expect(seen.at(-1)).toEqual([false, 'results']);

  // A new query is loading in the very render that starts it.
  seen.length = 0;
  act(() => root.render(<Results query="b" />));

  expect(seen[0]).toEqual([true, 'results']);

  act(() => root.unmount());
});

test('useQuery is not loading after an error or an abort', async () => {
  const { result } = renderHook(() =>
    useQuery(() => Promise.reject(new Error('Down')), []),
  );

  expect(result.current.loading).toBe(true);

  await waitFor(() => expect(result.current.error?.message).toBe('Down'));

  expect(result.current.loading).toBe(false);

  const request = deferred<string>();
  const aborted = renderHook(() => useQuery(() => request.promise, []));

  expect(aborted.result.current.loading).toBe(true);

  act(() => aborted.result.current.abort());

  expect(aborted.result.current.loading).toBe(false);
  expect(aborted.result.current.error?.message).toBe('Aborted');
});

test('useQuery gives an error when get throws before it returns a promise', async () => {
  const { result } = renderHook(() =>
    useQuery((): Promise<string> => {
      throw new Error('No id');
    }, []),
  );

  await waitFor(() => expect(result.current.error?.message).toBe('No id'));

  expect(result.current.loading).toBe(false);
});

test.each([false, true])(
  'useQuery has no error when an Activity hides it while it loads (strict: %s)',
  async (strict) => {
    const requests: ((value: string) => void)[] = [];
    const states: string[] = [];

    function View() {
      const { data, error, loading } = useQuery(
        () => new Promise<string>((resolve) => requests.push(resolve)),
        [],
      );
      useEffect(() => {
        states.push(error?.message ?? 'no error');
      }, [error]);
      return <p>{loading ? 'Loading' : data}</p>;
    }

    const page = (mode: 'visible' | 'hidden') => {
      const view = (
        <Activity mode={mode}>
          <View />
        </Activity>
      );
      return strict ? <StrictMode>{view}</StrictMode> : view;
    };

    const { rerender } = render(page('visible'));

    // Hiding it cancels the request.
    rerender(page('hidden'));
    await act(async () => {});

    // Shown again, it starts a new one.
    rerender(page('visible'));

    expect(screen.getByText('Loading')).toBeVisible();

    await act(async () => requests.at(-1)!('Hello'));

    expect(screen.getByText('Hello')).toBeVisible();
    expect(new Set(states)).toEqual(new Set(['no error']));
  },
);

test('useMutation runs the mutation and can be reset', async () => {
  const save = vi.fn(async (name: string) => `saved ${name}`);
  const { result } = renderHook(() => useMutation(save));

  expect(result.current.isPending).toBe(false);

  await act(async () => {
    await result.current.mutate('Ola');
  });

  expect(save).toHaveBeenCalledWith('Ola');
  expect(result.current.data).toBe('saved Ola');
  expect(result.current.isPending).toBe(false);

  act(() => result.current.reset());

  expect(result.current.data).toBeNull();
});

test('useMutation uses the latest closure after props change', async () => {
  const deleted: Array<{ userId: number; item: string }> = [];
  const { result, rerender } = renderHook(
    ({ userId }) =>
      useMutation(async (item: string) => {
        deleted.push({ userId, item });
        return `${userId}:${item}`;
      }),
    { initialProps: { userId: 1 } },
  );

  const initialMutate = result.current.mutate;
  const initialReset = result.current.reset;

  rerender({ userId: 2 });

  expect(result.current.mutate).toBe(initialMutate);
  expect(result.current.reset).toBe(initialReset);

  // Calling either the current or previously captured mutate runs the latest closure.
  let response: string | undefined;
  await act(async () => {
    response = await initialMutate('todo-1');
  });

  expect(response).toBe('2:todo-1');
  expect(deleted).toEqual([{ userId: 2, item: 'todo-1' }]);
  expect(result.current.data).toBe('2:todo-1');

  rerender({ userId: 3 });
  await act(async () => {
    response = await result.current.mutate('todo-2');
  });

  expect(response).toBe('3:todo-2');
  expect(deleted).toEqual([
    { userId: 2, item: 'todo-1' },
    { userId: 3, item: 'todo-2' },
  ]);
  expect(result.current.data).toBe('3:todo-2');
});

test('useMutation uses the latest closure when retrying after an error', async () => {
  const { result, rerender } = renderHook(
    ({ token }) =>
      useMutation(async (name: string) => {
        if (token === 'expired') {
          throw new Error('Unauthorized');
        }
        return `${token}:${name}`;
      }),
    { initialProps: { token: 'expired' } },
  );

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
  expect(result.current.isPending).toBe(false);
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

test('useMutation updates the ref before child useEffect runs', async () => {
  const seen: number[] = [];

  function Child({
    userId,
    run,
  }: {
    userId: number;
    run: (value: undefined) => Promise<number>;
  }) {
    useEffect(() => {
      if (userId > 1) {
        void run(undefined);
      }
    }, [userId, run]);
    return null;
  }

  function Parent({ userId }: { userId: number }) {
    const mutation = useMutation(async () => {
      seen.push(userId);
      return userId;
    });
    return <Child userId={userId} run={mutation.mutate} />;
  }

  const { rerender } = render(<Parent userId={1} />);
  await act(async () => {
    rerender(<Parent userId={2} />);
  });

  expect(seen).toEqual([2]);
});

test('useMutation updates the ref before child useLayoutEffect runs', async () => {
  const seen: number[] = [];

  function Child({
    userId,
    run,
  }: {
    userId: number;
    run: (value: number) => Promise<number>;
  }) {
    useLayoutEffect(() => {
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

  const { rerender } = render(<Parent userId={1} />);
  await act(async () => {
    rerender(<Parent userId={2} />);
  });

  expect(seen).toEqual([2]);
});

test('useMutation invokes the callback without binding the internal ref as this', async () => {
  const receivers: unknown[] = [];
  async function save(this: unknown, name: string) {
    receivers.push(this);
    return name;
  }

  const { result } = renderHook(() => useMutation(save));
  await act(async () => {
    await result.current.mutate('Ola');
  });

  expect(receivers).toEqual([undefined]);
});

test.each(['newer pending', 'newer resolved', 'reset'] as const)(
  'useMutation ignores a stale result with %s',
  async (state) => {
    const { result } = renderHook(() =>
      useMutation((work: Promise<string>) => work),
    );
    const old = deferred<string>();
    const next = deferred<string>();
    let first!: Promise<string>;
    let second!: Promise<string>;
    act(() => {
      first = result.current.mutate(old.promise);
    });
    if (state === 'reset') {
      act(() => result.current.reset());
    } else {
      act(() => {
        second = result.current.mutate(next.promise);
      });
    }
    if (state === 'newer resolved') {
      await act(async () => {
        next.resolve('new');
        await second;
      });
    }
    await act(async () => {
      if (state === 'reset') {
        old.reject(new Error('stale'));

        await expect(first).rejects.toThrow('stale');
      } else {
        old.resolve('old');

        await expect(first).resolves.toBe('old');
      }
    });

    expect(result.current).toMatchObject({
      isPending: state === 'newer pending',
      error: null,
      data: state === 'newer resolved' ? 'new' : null,
      resolvedCount: state === 'newer resolved' ? 1 : 0,
    });

    if (state === 'newer pending') {
      await act(async () => {
        next.resolve('new');
        await second;
      });
    }
  },
);

test('hashKey distinguishes objects that differ only in an own __proto__ key', () => {
  const a = JSON.parse('{"__proto__": 1}');
  const b = JSON.parse('{"__proto__": 2}');

  expect(hashKey(a)).not.toBe(hashKey(b));
});
