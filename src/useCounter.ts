import { useCallback, useState } from 'react';

export function useCounter(
  initialCount: number | (() => number) = 0
): [number, () => void] {
  const [count, setCount] = useState(initialCount);

  const increaseCounter = useCallback(() => setCount(count => count + 1), []);

  return [count, increaseCounter];
}
