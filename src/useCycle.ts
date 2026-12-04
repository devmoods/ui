import { useState } from 'react';

export function useCycle<T>(values: T[]) {
  const [index, setIndex] = useState(0);
  const length = values.length;
  // The list can be empty, or shorter than when the index was set.
  // Wrap the index on read, and never divide by zero.
  const next = () =>
    setIndex((prev) => (length === 0 ? 0 : (prev + 1) % length));

  return {
    value: values[length === 0 ? 0 : index % length],
    next,
  };
}
