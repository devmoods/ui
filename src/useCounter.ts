import * as React from 'react';

export function useCounter(
  initialCount: number | (() => number) = 0,
  step: number = 1,
) {
  const [count, setCount] = React.useState(initialCount);

  const increase = React.useCallback(
    () => setCount((prevCount) => prevCount + step),
    [step],
  );

  const decrease = React.useCallback(
    () => setCount((prevCount) => prevCount - step),
    [step],
  );

  const reset = React.useCallback(() => setCount(initialCount), [initialCount]);

  return {
    value: count,
    increase,
    decrease,
    reset,
  };
}
