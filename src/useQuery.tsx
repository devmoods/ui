import {
  useCallback,
  useReducer,
  useRef,
  useState,
  type DependencyList,
} from 'react';
import {
  useAbortablePromise,
  useMutation as _useMutation,
} from 'use-abortable-promise';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { isDeepEqual } from './utils';

export function useQuery<T>(
  get: (signal: AbortSignal | undefined) => Promise<T>,
  inputs: DependencyList,
) {
  const [counter, refetch] = useReducer(() => performance.now(), 0);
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
  // keep the latest `mutationFn` in a ref and pass a stable wrapper.
  const latestMutationFn = useRef(mutationFn);
  useSafeLayoutEffect(() => {
    latestMutationFn.current = mutationFn;
  }, [mutationFn]);

  const runMutation = useCallback(
    (value: Input) => latestMutationFn.current(value),
    [],
  );
  const [result, mutate, reset] = _useMutation(runMutation);
  return {
    ...result,
    isPending: result.loading,
    mutate,
    reset,
  };
}

export function hashKey(obj: unknown): string {
  return JSON.stringify(obj, (key, value) => {
    if (value === null || value === undefined) {
      return String(value);
    }

    if (typeof value === 'object') {
      if (Array.isArray(value)) {
        return value;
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
