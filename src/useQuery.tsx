import { TimeoutError } from '@devmoods/fetch';
import * as React from 'react';
import { useAbortablePromise, useMutation } from 'use-abortable-promise';

export function useQuery<T>(
  get: (signal: AbortSignal | undefined) => Promise<T>,
  inputs: React.DependencyList
) {
  const [result, abort] = useAbortablePromise(async signal => {
    try {
      return await get(signal);
    } catch (error) {
      if (error instanceof TimeoutError) {
        abort();
      }
      throw error;
    }
  }, inputs);

  return result;
}

export { useMutation };
