import {
  useCallback,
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
  const [result, abort] = useAbortablePromise(get, [
    hashKey([...inputs, counter]),
  ]);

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

  return { data: last.data, ...rest, abort, refetch };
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
  return JSON.stringify(obj, (_key, value) => {
    if (value === undefined) {
      return '\0undefined';
    }
    if (typeof value === 'number' && !Number.isFinite(value)) {
      return `\0${value}`;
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
      if (value instanceof URL) {
        return `\0URL:${value.href}`;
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
