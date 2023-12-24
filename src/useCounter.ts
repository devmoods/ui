import { useState, useCallback } from 'react';

export function useCounter(
  initialCount: number | (() => number) = 0,
  step: number = 1,
) {
  const [count, setCount] = useState(initialCount);

  const increase = useCallback(
    () => setCount((prevCount) => prevCount + step),
    [step],
  );

  const decrease = useCallback(
    () => setCount((prevCount) => prevCount - step),
    [step],
  );

  const reset = useCallback(() => setCount(initialCount), [initialCount]);

  return {
    value: count,
    increase,
    decrease,
    reset,
  };
}
