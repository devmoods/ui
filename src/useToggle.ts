import * as React from 'react';

function toggleReducer(state: boolean, value?: boolean) {
  if (typeof value === 'boolean') {
    return value;
  }
  return !state;
}

export function useToggle(
  initialValue: boolean = false,
): [boolean, (nextValue?: any) => void] {
  return React.useReducer(toggleReducer, initialValue);
}
