import * as React from 'react';

export function useBoolean(initialValue: boolean | (() => boolean) = false) {
  const [value, setValue] = React.useState<boolean>(initialValue);
  const toggle = React.useCallback(() => setValue(v => !v), []);
  const enable = React.useCallback(() => setValue(true), []);
  const disable = React.useCallback(() => setValue(false), []);

  return { value, toggle, enable, disable };
}
