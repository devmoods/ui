import * as React from 'react';

export type UseBoolean = ReturnType<typeof useBoolean>;

export function useBoolean(initialValue: boolean | (() => boolean) = false) {
  const [value, setValue] = React.useState<boolean>(initialValue);
  const toggle = React.useCallback(() => setValue(v => !v), []);
  const enable = React.useCallback(() => setValue(true), []);
  const disable = React.useCallback(() => setValue(false), []);

  return React.useMemo(() => ({ value, toggle, enable, disable }), [
    value,
    toggle,
    enable,
    disable
  ]);
}
