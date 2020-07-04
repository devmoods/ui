import { useState } from 'react';

export function useCycle<T>(values: T[]) {
  const [index, setIndex] = useState(0);
  const onNext = () => setIndex(prev => (prev + 1) % values.length);
  return [values[index], onNext] as const;
}
