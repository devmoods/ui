const MAX_ENTRIES = 200;

/**
 * Reads or populates a module-level cache with a fixed upper bound, evicting
 * the oldest entry once full so long-running SSR servers do not leak memory
 * across arbitrary locales, time zones, or formatting options.
 */
export function cacheGetOrSet<V>(
  cache: Map<string, V>,
  key: string,
  create: () => V,
  maxEntries = MAX_ENTRIES,
): V {
  const existing = cache.get(key);
  if (existing !== undefined) {
    return existing;
  }
  const value = create();
  if (cache.size >= maxEntries) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) {
      cache.delete(oldest);
    }
  }
  cache.set(key, value);
  return value;
}
