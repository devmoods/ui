import { useCallback, useMemo, useReducer, useState } from 'react';
import isEqual from 'react-fast-compare';

type RowSelectionAction<T> =
  | { type: 'toggle'; id: string }
  | { type: 'toggleAll' }
  | { type: 'select'; values: T[] }
  | { type: '_reset' };

/**
 * Holds which rows are selected. Only ids in `availableIds` can be
 * selected, and each id counts once, so `length` and `indeterminate` match
 * the rows on screen.
 */
export function useTableRowSelection<T extends string>(availableIds: string[]) {
  const available = new Set(availableIds);

  const [selected, dispatch] = useReducer(
    (state: string[], action: RowSelectionAction<T>) => {
      if (action.type === 'toggleAll') {
        if (state.length > 0) {
          return [];
        }
        return Array.from(available);
      } else if (action.type === 'toggle') {
        if (!available.has(action.id)) {
          return state;
        }
        const set = new Set(state);
        if (set.has(action.id)) {
          set.delete(action.id);
        } else {
          set.add(action.id);
        }
        return Array.from(set);
      }

      if (action.type === 'select') {
        return Array.from(new Set(action.values.map(String))).filter((id) =>
          available.has(id),
        );
      }

      // '_reset': drop rows that are no longer available.
      return state.filter((id) => available.has(id));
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

  // A table calls `has` for every row, so it must not search the array.
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  return {
    has(id: string | number) {
      return selectedSet.has(String(id));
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
    indeterminate: selected.length > 0 && selected.length < available.size,
  };
}
