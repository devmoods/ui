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

// Finds a property that was added to an array, a Map or another built-in
// type. The indexes of an array come first in its keys.
function hasExtraKey(value: object) {
  const lastIndex =
    Array.isArray(value) && value.length ? `${value.length - 1}` : undefined;
  return Object.keys(value).at(-1) !== lastIndex;
}

// Finds what the equality check can not see. An object made from a class can
// have private fields, and one with its own toString or valueOf is only
// compared by that. Downloads like a Blob or an ImageBitmap are such objects
// too: files of the same size and type can differ. Check inside response
// objects, but only when a comparison would reuse one.
function canHideChange(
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

  // The equality check compared all there is in the built-in types, but not
  // the fields of a class that extends one.
  const prototype = Object.getPrototypeOf(value);
  if (ArrayBuffer.isView(value)) {
    return (
      prototype !== DataView.prototype &&
      Object.getPrototypeOf(prototype) !==
        Object.getPrototypeOf(Uint8Array.prototype)
    );
  }
  if (prototype === null || prototype === Object.prototype) {
    if (
      (typeof value.toString === 'function' &&
        value.toString !== Object.prototype.toString) ||
      (typeof value.valueOf === 'function' &&
        value.valueOf !== Object.prototype.valueOf)
    ) {
      return true;
    }
  } else if (
    ![Array, Map, Set, Date, RegExp].some(
      (type) => type.prototype === prototype,
    ) ||
    hasExtraKey(value) ||
    hasExtraKey(previous)
  ) {
    return true;
  }

  if (prototype === Map.prototype) {
    return [...(value as Map<unknown, unknown>)].some(([key, item]) =>
      canHideChange(item, (previous as Map<unknown, unknown>).get(key), seen),
    );
  }

  // Use the fresh result for accessors, as reading them can start work.
  return Object.keys(value).some((key) => {
    const next = Object.getOwnPropertyDescriptor(value, key);
    const old = Object.getOwnPropertyDescriptor(previous, key);
    return (
      !next ||
      !old ||
      !('value' in next) ||
      !('value' in old) ||
      canHideChange(next.value, old.value, seen)
    );
  });
}

// Any value can be thrown. One with a message is kept as it is, as an error
// from another window is not an `instanceof Error` here.
function toError(reason: unknown): Error {
  if (typeof (reason as Error | undefined)?.message === 'string') {
    return reason as Error;
  }
  return new Error(
    typeof reason === 'string' && reason ? reason : 'The request failed',
    { cause: reason },
  );
}

// The longest delay setTimeout takes. A longer one fires at once.
const MAX_DELAY = 2 ** 31 - 1;

export interface UseQueryOptions<T = unknown> {
  /**
   * Keep showing the last data while a request for new inputs loads, and if
   * it fails. Use `false` when the inputs pick another record, like a
   * customer id. Then `data` is `null` while the last data came from other
   * inputs than the current ones. `refetch` always keeps the data.
   * @default true
   */
  keepData?: boolean;
  /**
   * Load again by itself, this many milliseconds after the last request was
   * done. `false` or 0 turns it off. A function gets the data for the current
   * inputs, or `null` before they have loaded, so it can stop when a job is
   * done.
   *
   * It pauses while the page is hidden. When the user comes back it loads at
   * once if the time has passed, and also when the network is back. `loading`
   * stays false, and `error` stays as it was until the request is done.
   * `abort` only stops the running request. Use `false` to stop for good.
   * @default false
   */
  refetchInterval?: number | false | ((data: T | null) => number | false);
}

export function useQuery<T>(
  get: (signal: AbortSignal | undefined) => Promise<T>,
  inputs: DependencyList,
  { keepData = true, refetchInterval = false }: UseQueryOptions<T> = {},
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

  // The key of the request that `refetchInterval` started.
  const [backgroundKey, setBackgroundKey] = useState<string | null>(null);

  // The request starts in an effect, so `result.loading` is false in the
  // render before it: on the server, in the first browser render and when
  // the inputs change. A key with no request started yet is loading too.
  // Set in the same effect pass as the start, so it adds no render.
  const [startedKey, setStartedKey] = useState<string | null>(null);
  useEffect(() => {
    setStartedKey(key);
    return () => {
      setStartedKey(null);
      // The same key can come back, when the inputs change and change back.
      // That request is not in the background. Keep the one that starts now.
      setBackgroundKey((current) => (current === key ? null : current));
    };
  }, [key]);
  const started = startedKey === key;
  const busy = result.loading || !started;
  // An <Activity> that hides the component cancels the request. That is no
  // error for the user: it starts again when the component is shown.
  const error: Error | null = started ? result.error : null;
  const inBackground = busy && backgroundKey === key;

  // Keep the error while a new request for the same inputs runs, so a message
  // with a button that loads again can stay until the answer is here. Other
  // inputs forget it at once, also when they change back.
  const [kept, setKept] = useState<{
    error: Error | null;
    lastError: Error | null;
    inputsKey: string;
  }>({ error: null, lastError: null, inputsKey });
  // Any value can be thrown, also `undefined` and NaN, so `error` does not
  // tell if a request failed. One that went well always has a result.
  const failed = !busy && !result.data;
  if (
    kept.inputsKey !== inputsKey ||
    (!busy &&
      (!Object.is(kept.error, error) || (kept.lastError != null) !== failed))
  ) {
    setKept({
      error,
      lastError: failed ? toError(error) : null,
      inputsKey,
    });
  }

  // Keep the last data while a new request loads. It is taken from `result`,
  // which only holds data from the latest request, so a slow old request
  // can never overwrite newer data. Keep equal JSON results stable for
  // dependency arrays. A cache hit needs no further inspection.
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
        (isDeepEqual(answer.data, last.data) &&
          !canHideChange(answer.data, last.data))
          ? last.data
          : answer.data,
    });
  }

  const currentData = last.inputsKey === inputsKey ? last.data : null;

  const delay =
    (typeof refetchInterval === 'function'
      ? refetchInterval(currentData)
      : refetchInterval) || 0;
  const cameOnline = useRef(false);
  useEffect(() => {
    // Read once, so it is forgotten with new inputs and when this is off.
    const retry = cameOnline.current && error;
    cameOnline.current = false;

    if (delay <= 0 || delay === Infinity) {
      return;
    }

    if (busy) {
      // Wait for the running request, so a slow one is never stopped by the
      // next. It can still fail from when the network was gone.
      const remember = () => {
        cameOnline.current = true;
      };
      window.addEventListener('online', remember);
      return () => window.removeEventListener('online', remember);
    }

    // By the clock, as timers stand still while a phone or a laptop sleeps.
    let dueAt = retry ? 0 : Date.now() + delay;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function load() {
      setBackgroundKey(`${counter + 1}:${inputsKey}`);
      refetch();
    }

    function schedule() {
      clearTimeout(timer);
      if (document.visibilityState !== 'hidden') {
        // Never longer than `delay`, also when the clock is set back.
        const wait = Math.max(Math.min(dueAt - Date.now(), delay), 0);
        timer =
          wait > MAX_DELAY
            ? setTimeout(schedule, MAX_DELAY)
            : setTimeout(load, wait);
      }
    }

    function onOnline() {
      dueAt = 0;
      schedule();
    }

    schedule();
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('online', onOnline);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('online', onOnline);
    };
  }, [busy, delay, counter, inputsKey, error]);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { data: _, ...rest } = result;

  return {
    data: keepData ? last.data : currentData,
    ...rest,
    error: inBackground ? kept.error : error,
    /**
     * The error of the last request that was done. Unlike `error`, it stays
     * while `refetch` loads again, so a `LoadError` with a "Try again" button
     * can stay too. It is `null` when the inputs change, and when a request
     * succeeds. A reason with no `message`, like a string or `undefined`, is
     * the `cause` of a new error.
     */
    lastError: kept.lastError,
    loading: busy && !inBackground,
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
