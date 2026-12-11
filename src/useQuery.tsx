import {
  useCallback,
  useEffect,
  useInsertionEffect,
  useReducer,
  useRef,
  useState,
  type DependencyList,
} from 'react';
import {
  useAbortablePromise,
  useMutation as _useMutation,
} from 'use-abortable-promise';

import { isDeepEqual } from './utils';

export function useQuery<T>(
  get: (signal: AbortSignal | undefined) => Promise<T>,
  inputs: DependencyList,
) {
  const [counter, refetch] = useReducer((count: number) => count + 1, 0);
  const key = hashKey([...inputs, counter]);
  const [result, abort] = useAbortablePromise(get, [key]);

  // The request starts in an effect, so `result.loading` is false in the
  // render before it: on the server, in the first browser render and when
  // the inputs change. A key with no request started yet is loading too.
  // Set in the same effect pass as the start, so it adds no render.
  const [startedKey, setStartedKey] = useState<string | null>(null);
  useEffect(() => {
    setStartedKey(key);
  }, [key]);
  const loading = result.loading || startedKey !== key;

  // Keep the last data while a new request loads. It is taken from `result`,
  // which only holds data from the latest request, so a slow old request
  // can never overwrite newer data. The old object is kept when the new
  // data is equal, so it is safe to use in dependency arrays.
  const [last, setLast] = useState<{ data: T | null; resolvedCount: number }>({
    data: null,
    resolvedCount: 0,
  });
  if (result.resolvedCount !== last.resolvedCount) {
    setLast({
      resolvedCount: result.resolvedCount,
      data: isDeepEqual(result.data, last.data) ? last.data : result.data,
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { data: _, ...rest } = result;

  return { data: last.data, ...rest, loading, abort, refetch };
}

export function useMutation<Input, ReturnValue>(
  mutationFn: (value: Input) => Promise<ReturnValue>,
) {
  // `_useMutation` captures its argument once in `useCallback(..., [])`, so
  // keep the latest `mutationFn` in a ref updated before layout effects run
  // and pass a stable wrapper.
  const latestMutationFn = useRef(mutationFn);
  useInsertionEffect(() => {
    latestMutationFn.current = mutationFn;
  }, [mutationFn]);

  const runMutation = useCallback((value: Input) => {
    const fn = latestMutationFn.current;
    return fn(value);
  }, []);
  const [result, mutate, reset] = _useMutation(runMutation);
  return {
    ...result,
    isPending: result.loading,
    mutate,
    reset,
  };
}

export function hashKey(obj: unknown): string {
  return JSON.stringify(obj, function (key, value) {
    // JSON.stringify calls toJSON() before the replacer, turning URL into a string.
    const raw =
      this != null && typeof this === 'object'
        ? (this as Record<string, unknown>)[key]
        : value;
    if (raw instanceof URL) {
      return `\0URL:${raw.href}`;
    }
    if (raw instanceof URLSearchParams) {
      return `\0URLSearchParams:${raw.toString()}`;
    }
    if (raw instanceof Headers) {
      return `\0Headers:${hashKey([...raw.entries()])}`;
    }
    if (raw instanceof FormData) {
      return `\0FormData:${hashKey([...raw.entries()])}`;
    }
    if (value === undefined) {
      return '\0undefined';
    }
    if (typeof value === 'number' && !Number.isFinite(value)) {
      return `\0${value}`;
    }
    // JSON.stringify throws on a BigInt, like an id from a database.
    if (typeof value === 'bigint') {
      return `\0BigInt:${value}`;
    }
    if (typeof value === 'string' && value.startsWith('\0')) {
      return `\0${value}`;
    }

    if (value !== null && typeof value === 'object') {
      if (Array.isArray(value)) {
        return value;
      }
      if (value instanceof Set) {
        return `\0Set:${hashKey([...value])}`;
      }
      if (value instanceof Map) {
        return `\0Map:${hashKey([...value.entries()])}`;
      }
      if (value instanceof RegExp) {
        return `\0RegExp:${value.toString()}`;
      }
      if (typeof File !== 'undefined' && value instanceof File) {
        return `\0File:${hashKey([value.name, value.size, value.type, value.lastModified])}`;
      }
      if (typeof Blob !== 'undefined' && value instanceof Blob) {
        return `\0Blob:${hashKey([value.size, value.type])}`;
      }
      // Objects with a class and no own keys keep their state where it can
      // not be read. One with its own toString, like `Intl.Locale`, is
      // compared by that text. Others only by their class, like before, as
      // identity would fetch on every render for one made while rendering.
      const prototype = Object.getPrototypeOf(value);
      if (
        prototype !== Object.prototype &&
        prototype !== null &&
        Object.keys(value).length === 0
      ) {
        const text =
          value.toString === Object.prototype.toString ? '' : String(value);
        return `\0Object:${value.constructor?.name ?? ''}:${text}`;
      }
      return Object.keys(value)
        .sort()
        .reduce<Record<string, unknown>>((result, item) => {
          result[item] = value[item];
          return result;
        }, {});
    }

    return value;
  });
}
