import { useReducer, type ActionDispatch } from 'react';

function toggleReducer(state: boolean, value?: boolean) {
  if (typeof value === 'boolean') {
    return value;
  }
  return !state;
}

export function useToggle(
  initialValue: boolean = false,
): [boolean, ActionDispatch<[] | [boolean]>] {
  return useReducer(toggleReducer, initialValue);
}
