import { useCallback, useMemo, useRef } from 'react';

import { type FormProps } from './Form';
import { type ObjectSchema, type SchemaValueType } from './types';

/**
 * Returns props you can add to a `<Form />` to automatically persist
 * values in `sessionStorage` and survive page refreshes.
 */
export function useFormStorage<T extends ObjectSchema>(
  key: string,
  storage: Storage = window.sessionStorage,
  debounceMs: number = 400,
) {
  const initialValues: Partial<SchemaValueType<T>> = useMemo(() => {
    try {
      return JSON.parse(storage.getItem(key) || 'null') || {};
    } catch {
      return {};
    }
  }, [key, storage]);

  const onFormValuesChanged: FormProps<T>['onFormValuesChanged'] =
    useDebouncedCallback((values) => {
      try {
        storage.setItem(key, JSON.stringify(values));
      } catch {
        //
      }
    }, debounceMs);

  return { initialValues, onFormValuesChanged };
}

function useDebouncedCallback<TFunc extends (...args: any[]) => any>(
  func: TFunc,
  waitMs: number,
) {
  const timeout = useRef<ReturnType<typeof setTimeout>>(null);

  return useCallback(
    (...args: any[]) => {
      const runLater = () => {
        if (timeout.current) {
          clearTimeout(timeout.current);
        }
        func(...args);
      };

      if (timeout.current) {
        clearTimeout(timeout.current);
      }
      timeout.current = setTimeout(runLater, waitMs);
    },
    [func, waitMs],
  );
}
