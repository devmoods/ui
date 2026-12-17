// The longest delay setTimeout takes. A longer one fires after about 1ms.
const MAX_DELAY = 2 ** 31 - 1;

/**
 * Like setTimeout, but delays longer than setTimeout allows (about 24.8
 * days) still wait the full time. A delay below 0 runs on the next timer.
 * Returns a function that cancels it.
 */
export function setLongTimeout(callback: () => void, delay: number) {
  let remaining = Math.max(0, delay);
  let timeoutId: ReturnType<typeof setTimeout>;
  const schedule = () => {
    const wait = Math.min(remaining, MAX_DELAY);
    remaining -= wait;
    timeoutId = setTimeout(() => {
      if (remaining > 0) {
        schedule();
        return;
      }
      callback();
    }, wait);
  };
  schedule();

  return () => {
    clearTimeout(timeoutId);
  };
}
