import * as React from 'react';

export function useCycle<T>(values: T[]) {
  const [index, setIndex] = React.useState(0);
  const next = () => setIndex((prev) => (prev + 1) % values.length);

  return {
    value: values[index],
    next,
  };
}
