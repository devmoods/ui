import { useState } from 'react';

export function useCycle<T>(values: T[]) {
  const [index, setIndex] = useState(0);
  const next = () => setIndex((prev) => (prev + 1) % values.length);

  return {
    value: values[index],
    next,
  };
}
