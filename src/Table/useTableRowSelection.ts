import { useCallback, useReducer, useState } from 'react';
import isEqual from 'react-fast-compare';

type RowSelectionAction<T> =
  | { type: 'toggle'; id: string }
  | { type: 'toggleAll' }
  | { type: 'select'; values: T[] }
  | { type: '_reset' };

export function useTableRowSelection<T extends string>(availableIds: string[]) {
  const [selected, dispatch] = useReducer(
    (state: string[], action: RowSelectionAction<T>) => {
      if (action.type === 'toggleAll') {
        if (state.length > 0) {
          return [];
        }
        return availableIds;
      } else if (action.type === 'toggle') {
        const set = new Set(state);
        if (set.has(action.id)) {
          set.delete(action.id);
        } else {
          set.add(action.id);
        }
        return Array.from(set);
      }

      if (action.type === 'select') {
        return Array.from(action.values);
      }

      if (action.type === '_reset') {
        return state.filter((id) => availableIds.includes(id as any));
      }

      return state;
    },
    [],
  );

  const [prevAvailableIds, setPrevAvailableIds] = useState(availableIds);

  if (!isEqual(prevAvailableIds, availableIds)) {
    setPrevAvailableIds(availableIds);
    dispatch({ type: '_reset' });
  }

  const select = useCallback(
    (values: T[]) => dispatch({ type: 'select', values }),
    [],
  );

  return {
    has(id: string | number) {
      return selected.includes(String(id));
    },
    toggleAll() {
      dispatch({ type: 'toggleAll' });
    },
    toggle(id: string | number) {
      dispatch({ type: 'toggle', id: String(id) });
    },
    get length() {
      return selected.length;
    },
    select,
    indeterminate:
      selected.length > 0 && selected.length !== availableIds.length,
  };
}
