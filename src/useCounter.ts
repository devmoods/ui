import * as React from 'react';

export function useCounter(
  initialCount: number | (() => number) = 0
): [number, () => void] {
  const [count, setCount] = React.useState(initialCount);

  const increaseCounter = React.useCallback(
    () => setCount(count => count + 1),
    []
  );

  return [count, increaseCounter];
}
