import { useReducer } from 'react';

type RowSelectionAction =
  | { type: 'toggle'; id: string }
  | { type: 'toggleAll' };

export function useTableRowSelection(availableIds: string[]) {
  const [selected, dispatch] = useReducer(
    (state: string[], action: RowSelectionAction) => {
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
      return state;
    },
    [],
  );

  return {
    has(id: string | number) {
      return selected.includes(`${id}`);
    },
    toggleAll() {
      dispatch({ type: 'toggleAll' });
    },
    toggle(id: string | number) {
      dispatch({ type: 'toggle', id: `${id}` });
    },
    get length() {
      return selected.length;
    },
  };
}
