import { useReducer, useRef, type DependencyList } from 'react';
import isEqual from 'react-fast-compare';
import {
  useAbortablePromise,
  useMutation as _useMutation,
} from 'use-abortable-promise';

export function useQuery<T>(
  get: (signal: AbortSignal | undefined) => Promise<T>,
  inputs: DependencyList,
) {
  const previousData = useRef<Awaited<ReturnType<typeof get>> | undefined>(
    undefined,
  );

  const [counter, refetch] = useReducer(() => performance.now(), 0);
  const [result, abort] = useAbortablePromise(
    async (signal) => {
      const data = await get(signal!);
      if (!isEqual(data, previousData.current)) {
        previousData.current = data;
      }
      return data;
    },
    [hashKey([...inputs, counter])],
  );

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { data: _, ...rest } = result;
  // eslint-disable-next-line react-compiler/react-compiler
  const data = previousData.current ?? null;
  return { data, ...rest, abort, refetch };
}

export function useMutation<Input, ReturnValue>(
  mutationFn: (value: Input) => Promise<ReturnValue>,
) {
  const [result, mutate, reset] = _useMutation(mutationFn);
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
