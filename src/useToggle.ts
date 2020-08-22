import * as React from 'react';

export function useToggle(
  initialValue: boolean | (() => boolean) = false
): [boolean, (nextValue?: any) => void] {
  const [value, setValue] = React.useState<boolean>(initialValue);

  const toggle = React.useCallback(
    (nextValue?: any) => {
      if (typeof nextValue === 'boolean') {
        setValue(nextValue);
      } else {
        setValue(currentValue => !currentValue);
      }
    },
    [setValue]
  );

  return [value, toggle];
}
