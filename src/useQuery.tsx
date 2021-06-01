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

export function useMutation<T>(fn: (value: T) => Promise<T>) {
  const [result, setResult] = React.useState<T | null>(null);
  const [error, setError] = React.useState<Error | null>(null);

  const execute = async (value: T) => {
    try {
      setResult(null);
      setError(null);
      const returnValue = await fn(value);
      setResult(returnValue);
      return returnValue;
    } catch (error) {
      setError(error);
      setResult(null);
    }
  };

  return { error, result, execute };
}
