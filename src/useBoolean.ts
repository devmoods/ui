import { useState, useCallback, useMemo } from 'react';

export type UseBoolean = ReturnType<typeof useBoolean>;

export function useBoolean(initialValue: boolean | (() => boolean) = false) {
  const [value, setValue] = useState<boolean>(initialValue);
  const toggle = useCallback(() => setValue((v) => !v), []);
  const enable = useCallback(() => setValue(true), []);
  const disable = useCallback(() => setValue(false), []);

  return useMemo(
    () => ({ value, toggle, enable, disable }),
    [value, toggle, enable, disable],
  );
}
