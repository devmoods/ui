import {
  useCallback,
  useEffect,
  useInsertionEffect,
  useReducer,
  useRef,
  useState,
  type DependencyList,
} from 'react';
import { useAbortablePromise } from 'use-abortable-promise';

import { isDeepEqual } from './utils';

// These results keep their contents outside enumerable properties. Even
// files of the same size and type can hold different downloads. Check
// inside response objects too, but only when a comparison would reuse one.
function hasNewDownload(
  value: unknown,
  previous: unknown,
  seen = new WeakMap<object, object>(),
): boolean {
  // Skip shared branches before reading their keys or any lazy getters.
  if (
    value === previous ||
    !value ||
    typeof value !== 'object' ||
    !previous ||
    typeof previous !== 'object' ||
    seen.get(value) === previous
  ) {
    return false;
  }
  seen.set(value, previous);
  if (ArrayBuffer.isView(value)) {
    // The equality check already compared the bytes.
    return false;
  }
  if (Symbol.toStringTag in value) {
    // Native downloads have a data property on their prototype. Calling
    // Object.prototype.toString would also run an app's lazy tag getter.
    let owner = value;
    while (owner && !Object.hasOwn(owner, Symbol.toStringTag)) {
      owner = Object.getPrototypeOf(owner);
    }
    const tag =
      owner &&
      Object.getOwnPropertyDescriptor(owner, Symbol.toStringTag)?.value;
    if (
      typeof tag !== 'string' ||
      /^(ArrayBuffer|SharedArrayBuffer|AudioBuffer|Blob|File|FormData|Headers|ImageBitmap|Request|Response|ReadableStream)$/.test(
        tag,
      )
    ) {
      return true;
    }
    if (tag === 'Map') {
      // Use the native methods so this pass does not read custom accessors.
      try {
        for (const [key, item] of Map.prototype.entries.call(value)) {
          if (
            hasNewDownload(item, Map.prototype.get.call(previous, key), seen)
          ) {
            return true;
          }
        }
        return false;
      } catch {
        // A custom tag can claim to be a Map.
        return true;
      }
    }
  }

  // The equality check can use toString or valueOf without reading fields.
  // Use the fresh result for accessors it skipped.
  return Object.keys(value).some((key) => {
    const next = Object.getOwnPropertyDescriptor(value, key);
    const old = Object.getOwnPropertyDescriptor(previous, key);
    return (
      !next ||
      !old ||
      !('value' in next) ||
      !('value' in old) ||
      hasNewDownload(next.value, old.value, seen)
    );
  });
}

export interface UseQueryOptions {
  /**
   * Keep showing the last data while a request for new inputs loads, and if
   * it fails. Use `false` when the inputs pick another record, like a
   * customer id. Then `data` is `null` while the last data came from other
   * inputs than the current ones. `refetch` always keeps the data.
   * @default true
   */
  keepData?: boolean;
}

export function useQuery<T>(
  get: (signal: AbortSignal | undefined) => Promise<T>,
  inputs: DependencyList,
  { keepData = true }: UseQueryOptions = {},
) {
  const [counter, refetch] = useReducer((count: number) => count + 1, 0);
  // A copy, so a `toJSON` on the list itself can not hide its values.
  const inputsKey = hashKey([...inputs]);
  const key = `${counter}:${inputsKey}`;
  // Async, so a `get` that throws before it returns a promise gives an
  // error too, and does not take down the app. The answer carries its
  // inputs, as they can have changed when it is rendered.
  const [result, abort] = useAbortablePromise(
    async (signal: AbortSignal | undefined) => ({
      data: await get(signal),
      inputsKey,
    }),
    [key],
  );

  // The request starts in an effect, so `result.loading` is false in the
  // render before it: on the server, in the first browser render and when
  // the inputs change. A key with no request started yet is loading too.
  // Set in the same effect pass as the start, so it adds no render.
  const [startedKey, setStartedKey] = useState<string | null>(null);
  useEffect(() => {
    setStartedKey(key);
    return () => setStartedKey(null);
  }, [key]);
  const started = startedKey === key;

  // Keep the last data while a new request loads. It is taken from `result`,
  // which only holds data from the latest request, so a slow old request
  // can never overwrite newer data. Keep equal JSON results stable for
  // dependency arrays. A cache hit needs no further inspection. Without
  // `keepData`, never reuse data from other inputs: two records can be equal
  // to the check, like class instances with the same `toString()`.
  const [last, setLast] = useState<{
    data: T | null;
    inputsKey: string | null;
    resolvedCount: number;
  }>({
    data: null,
    inputsKey: null,
    resolvedCount: 0,
  });
  const answer = result.data;
  if (answer && result.resolvedCount !== last.resolvedCount) {
    setLast({
      resolvedCount: result.resolvedCount,
      inputsKey: answer.inputsKey,
      data:
        answer.data === last.data ||
        ((keepData || answer.inputsKey === last.inputsKey) &&
          isDeepEqual(answer.data, last.data) &&
          !hasNewDownload(answer.data, last.data))
          ? last.data
          : answer.data,
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { data: _, ...rest } = result;

  return {
    data: keepData || last.inputsKey === inputsKey ? last.data : null,
    ...rest,
    // An <Activity> that hides the component cancels the request. That is no
    // error for the user: it starts again when the component is shown.
    error: started ? result.error : null,
    loading: result.loading || !started,
    abort,
    refetch,
  };
}

const emptyMutation = {
  data: null,
  error: null,
  loading: false,
  resolvedCount: 0,
};

export function useMutation<Input, ReturnValue>(
  mutationFn: (value: Input) => Promise<ReturnValue>,
) {
  type Result = { loading: boolean; resolvedCount: number } & (
    | { data: ReturnValue | null; error: null }
    | { data: null; error: Error }
  );
  const [result, setResult] = useState<Result>(emptyMutation);
  const latestMutationFn = useRef(mutationFn);
  useInsertionEffect(() => {
    latestMutationFn.current = mutationFn;
  }, [mutationFn]);

  // A caller still gets its own result. Only the latest call since reset
  // owns the state shown by the hook.
  const generation = useRef(0);
  const mutate = useCallback(async (value: Input) => {
    const id = ++generation.current;
    setResult((previous) => ({
      ...emptyMutation,
      loading: true,
      resolvedCount: previous.resolvedCount,
    }));
    try {
      const fn = latestMutationFn.current;
      const data = await fn(value);
      if (id === generation.current) {
        setResult((previous) => ({
          data,
          error: null,
          loading: false,
          resolvedCount: previous.resolvedCount + 1,
        }));
      }
      return data;
    } catch (error) {
      if (id === generation.current) {
        setResult((previous) => ({
          ...previous,
          data: null,
          error: error as Error,
          loading: false,
        }));
      }
      throw error;
    }
  }, []);
  const reset = useCallback(() => {
    generation.current++;
    setResult(emptyMutation);
  }, []);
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
    if (raw != null && typeof raw === 'object') {
      const rawTag = Object.prototype.toString.call(raw);
      // toJSON() makes a Date its ISO string, or null when it is invalid.
      if (
        rawTag === '[object Date]' &&
        typeof (raw as Date).getTime === 'function'
      ) {
        return `\0Date:${(raw as Date).getTime()}`;
      }
      if (rawTag === '[object URL]' && typeof (raw as URL).href === 'string') {
        return `\0URL:${(raw as URL).href}`;
      }
      if (
        rawTag === '[object URLSearchParams]' &&
        typeof (raw as URLSearchParams).toString === 'function' &&
        (raw as URLSearchParams).toString !== Object.prototype.toString &&
        typeof (raw as URLSearchParams).entries === 'function'
      ) {
        return `\0URLSearchParams:${(raw as URLSearchParams).toString()}`;
      }
      if (
        rawTag === '[object Headers]' &&
        typeof (raw as Headers).entries === 'function' &&
        typeof (raw as Headers).get === 'function'
      ) {
        return `\0Headers:${hashKey([...(raw as Headers).entries()])}`;
      }
      if (
        rawTag === '[object FormData]' &&
        typeof (raw as FormData).entries === 'function' &&
        typeof (raw as FormData).get === 'function'
      ) {
        return `\0FormData:${hashKey([...(raw as FormData).entries()])}`;
      }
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
      const valueTag = Object.prototype.toString.call(value);
      if (
        valueTag === '[object Set]' &&
        typeof (value as Set<unknown>)[Symbol.iterator] === 'function' &&
        typeof (value as Set<unknown>).has === 'function'
      ) {
        return `\0Set:${hashKey([...(value as Set<unknown>)])}`;
      }
      if (
        valueTag === '[object Map]' &&
        typeof (value as Map<unknown, unknown>).entries === 'function' &&
        typeof (value as Map<unknown, unknown>).get === 'function'
      ) {
        return `\0Map:${hashKey([...(value as Map<unknown, unknown>).entries()])}`;
      }
      if (
        valueTag === '[object RegExp]' &&
        typeof (value as RegExp).source === 'string' &&
        typeof (value as RegExp).flags === 'string'
      ) {
        return `\0RegExp:/${(value as RegExp).source}/${(value as RegExp).flags}`;
      }
      if (
        valueTag === '[object File]' &&
        typeof (value as File).name === 'string' &&
        typeof (value as File).size === 'number' &&
        typeof (value as File).type === 'string' &&
        typeof (value as File).lastModified === 'number'
      ) {
        const file = value as File;
        return `\0File:${hashKey([file.name, file.size, file.type, file.lastModified])}`;
      }
      if (
        valueTag === '[object Blob]' &&
        typeof (value as Blob).size === 'number' &&
        typeof (value as Blob).type === 'string'
      ) {
        const blob = value as Blob;
        return `\0Blob:${hashKey([blob.size, blob.type])}`;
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
          Object.defineProperty(result, item, {
            value: value[item],
            writable: true,
            enumerable: true,
            configurable: true,
          });
          return result;
        }, {});
    }

    return value;
  });
}
