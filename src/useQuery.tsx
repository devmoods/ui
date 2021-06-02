import { TimeoutError } from '@devmoods/fetch';
import * as React from 'react';
import { useAbortablePromise } from 'use-abortable-promise';

export function useQuery<T>(
  key: string,
  get: (key: string, signal: AbortSignal | undefined) => Promise<T>
) {
  const [result, abort] = useAbortablePromise(
    async signal => {
      try {
        return await get(key, signal);
      } catch (error) {
        if (error instanceof TimeoutError) {
          abort();
        }
        throw error;
      }
    },
    [key]
  );

  return result;
}

export function useMutation<Input, ReturnValue>(
  fn: (value: Input) => Promise<ReturnValue>
) {
  const [data, setData] = React.useState<ReturnValue | null>(null);
  const [error, setError] = React.useState<Error | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [resolvedCount, setResolvedCount] = React.useState(0);

  const execute = async (value: Input) => {
    try {
      setData(null);
      setError(null);
      setLoading(true);
      const returnValue = await fn(value);
      setData(returnValue);
      setResolvedCount(c => c + 1);
      return returnValue;
    } catch (error) {
      setError(error);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  return [{ data, loading, error, resolvedCount }, execute] as const;
}
