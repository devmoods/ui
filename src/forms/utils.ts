export const guid = createGuid();

export function createGuid(start = 0) {
  let globalId = start;
  const fn = () => ++globalId;
  fn.reset = () => (globalId = 0);
  return fn;
}

export function last<T>(xs: T[]) {
  return xs.length === 0 ? undefined : xs[xs.length - 1];
}

export function orderProperties(
  properties: string[],
  order: string[] | null | undefined,
) {
  if (!Array.isArray(order)) {
    return properties;
  }

  const orderSet = new Set(order);
  const propertySet = new Set(properties);

  const result = [];
  for (const property of order) {
    if (!propertySet.has(property)) {
      continue;
    }

    result.push(property);
  }

  for (const property of properties) {
    if (orderSet.has(property)) {
      continue;
    }

    result.push(property);
  }

  return result;
}

export function invariant(condition: any, message?: string): asserts condition {
  if (condition) {
    return;
    /* v8 ignore next 5 */
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Invariant failed');
  }

  throw new Error(`Invariant failed: ${message || ''}`);
}

export function warning(cond: boolean, message: string) {
  if (cond) {
    return;
  }

  // eslint-disable-next-line no-console
  console.warn(message);

  try {
    throw new Error(message);
  } catch {
    //
  }
}
