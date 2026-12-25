/** Stands in for the network in the guides, so an example can be slow. */
export function wait(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}
