import { useEffect, useRef, useState } from 'react';

import { type PickerLoadOptions, type PickerOption } from './Picker';

// How long to wait after a key, so fast typing sends one request.
const SEARCH_DELAY = 250;

interface Result {
  search: string;
  options: readonly PickerOption[];
  failed: boolean;
}

export const noOptions: readonly PickerOption[] = [];

/**
 * The options of a `Picker` where `options` is a function: asks for them when
 * the list opens and while the user types. It never returns options for an older
 * search, so Enter can not choose one of them.
 */
export function useLoadedOptions(
  loadOptions: PickerLoadOptions | undefined,
  searchValue: string,
  open: boolean,
) {
  const search = searchValue.trim();
  const [result, setResult] = useState<Result | null>(null);
  // Every option that has been loaded, so a chosen one keeps its label when
  // it is not in the newest result.
  const [seen, setSeen] = useState<ReadonlyMap<string, PickerOption>>(
    () => new Map(),
  );

  // Each time the list opens, the options are loaded again. While it closes,
  // it keeps what it shows.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setResult(null);
    }
  }

  // The latest function is kept in a ref, so an inline function, which is
  // new on every render, does not start a new request each time.
  const latestLoad = useRef(loadOptions);
  useEffect(() => {
    latestLoad.current = loadOptions;
  }, [loadOptions]);

  const current = result?.search === search ? result : null;
  const loading = loadOptions != null && current == null;
  const shouldLoad = loading && open;

  useEffect(() => {
    if (!shouldLoad) {
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;

    const load = async () => {
      let options = noOptions;
      let failed = false;
      try {
        options = await latestLoad.current!(search, signal);
      } catch (error) {
        failed = true;
        // The list only says that it failed. A stopped request is no error.
        if (process.env.NODE_ENV !== 'production' && !signal.aborted) {
          // oxlint-disable-next-line no-console
          console.warn('Picker: could not load the options.', error);
        }
      }
      // An old request, or the list has closed.
      if (signal.aborted) {
        return;
      }
      setResult({ search, options, failed });
      setSeen(
        (previous) =>
          new Map([
            ...previous,
            ...options.map((option) => [option.value, option] as const),
          ]),
      );
    };
    const timeout = setTimeout(load, search === '' ? 0 : SEARCH_DELAY);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [shouldLoad, search]);

  return {
    options: current?.options ?? noOptions,
    seen,
    loading,
    failed: current?.failed ?? false,
    retry: () => setResult(null),
  };
}
