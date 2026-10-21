import { useCallback, useRef, useState } from 'react';

import { type FormProps } from './Form';
import { type ObjectSchema, type SchemaValueType } from './types';

import { useSafeLayoutEffect } from '../useSafeLayoutEffect';

const noValues = {};

/**
 * Returns props you can add to a `<Form />` to automatically persist
 * values in `sessionStorage` and survive page refreshes.
 *
 * Saved values are read after the first render, so a server render and the
 * first render in the browser are the same.
 */
export function useFormStorage<T extends ObjectSchema>(
  key: string,
  storage?: Storage,
  debounceMs: number = 400,
) {
  const [initialValues, setInitialValues] =
    useState<Partial<SchemaValueType<T>>>(noValues);

  // A layout effect runs before the browser paints, so the saved values
  // show without a flash of the empty form.
  useSafeLayoutEffect(() => {
    try {
      const store = storage ?? window.sessionStorage;
      setInitialValues(JSON.parse(store.getItem(key) || 'null') || noValues);
    } catch {
      setInitialValues(noValues);
    }
  }, [key, storage]);

  const onFormValuesChanged: FormProps<T>['onFormValuesChanged'] =
    useDebouncedCallback((values) => {
      try {
        const store = storage ?? window.sessionStorage;
        store.setItem(key, JSON.stringify(values));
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
