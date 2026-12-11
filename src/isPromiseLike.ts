/**
 * True for a promise, also one from another window, like an iframe, which
 * is not `instanceof Promise`, and for any other object with a `then`.
 */
export function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    (typeof value === 'object' || typeof value === 'function') &&
    value !== null &&
    typeof (value as PromiseLike<unknown>).then === 'function'
  );
}
