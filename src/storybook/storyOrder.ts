/**
 * Module exports come sorted A to Z, but a page should show its stories in
 * the order they are written. `storySources` keeps that order.
 */
export function orderStories<T>(
  stories: Record<string, T>,
  sources: Record<string, string>,
): Record<string, T> {
  const names = [
    ...Object.keys(sources).filter((name) => name in stories),
    ...Object.keys(stories).filter((name) => !(name in sources)),
  ];
  return Object.fromEntries(names.map((name) => [name, stories[name]]));
}
