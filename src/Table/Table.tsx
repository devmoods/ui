import * as React from 'react';
import { IoIosArrowDown, IoIosArrowUp } from 'react-icons/io/index.js';

import { cx, toArray } from '../utils';
import { VisuallyHidden } from '../VisuallyHidden';
import styles from './Table.module.scss';

export type TableOrder = 'desc' | 'asc';

export function TableContainer(props: React.HTMLProps<HTMLDivElement>) {
  return (
    <div
      {...props}
      // eslint-disable-next-line
      className={cx(styles.scrollableContainer, props.className)}
    />
  );
}

interface TableProps<T> extends React.HTMLProps<HTMLTableElement> {
  children?: React.ReactNode;
  loading?: boolean;
  renderHeaderRow: () => React.ReactNode;
  renderRow: (row: T, index: number) => React.ReactNode;
  items: T[] | null;
  footer?: React.ReactNode;
  caption?: React.ReactNode;
}

export function Table<T>({
  renderHeaderRow,
  renderRow,
  items,
  caption,
  ...props
}: TableProps<T>) {
  return (
    <table {...props} className={cx(styles.root, props.className)}>
      {caption && <VisuallyHidden as="caption">{caption}</VisuallyHidden>}
      <thead>{renderHeaderRow()}</thead>
      {items && items.length > 0 && (
        <tbody>{(items || []).map(renderRow)}</tbody>
      )}
    </table>
  );
}

export interface UseTableOptions<T> {
  initialOrderBy: keyof T;
  initialLimit?: number;
  initialPage?: number;
  initialOrder?: TableOrder;
}

export function useTable<T>({
  initialOrderBy,
  initialLimit = 10,
  initialPage = 1,
  initialOrder = 'desc'
}: UseTableOptions<T>) {
  const [limit, setLimit] = React.useState(initialLimit);
  const [page, setPage] = React.useState(initialPage);
  const [orderBy, setOrderBy] = React.useState<keyof T>(initialOrderBy);
  const [order, setOrder] = React.useState<TableOrder>(initialOrder);
  const offset = (page - 1) * limit;

  const onLimitChange = React.useCallback((newLimit: number) => {
    setLimit(newLimit);
    setPage(1);
  }, []);

  const onSort = React.useCallback(
    (column: keyof T) => {
      if (orderBy === column) {
        setOrder(prevOrder => (prevOrder === 'asc' ? 'desc' : 'asc'));
      }

      setOrderBy(column);
      setPage(1);
    },
    [orderBy]
  );

  const onPageChange = React.useCallback((value: number) => {
    setPage(value);
  }, []);

  return {
    limit,
    onLimitChange,
    page,
    onPageChange,
    orderBy,
    order,
    onSort,
    offset
  };
}

export function useStaticTableData<T>(
  items: T[],
  {
    limit,
    offset,
    orderBy,
    order
  }: {
    limit: number;
    offset: number;
    orderBy: keyof T;
    order: TableOrder;
  }
): { count: number; results: T[] } {
  return React.useMemo(() => {
    const results = items.sort((a, b) => {
      if (a[orderBy] < b[orderBy]) {
        return order === 'asc' ? -1 : 1;
      }

      if (a[orderBy] > b[orderBy]) {
        return order === 'asc' ? 1 : -1;
      }

      return 0;
    });

    return {
      count: results.length,
      results: results.slice(offset, offset + limit)
    };
  }, [items, limit, offset, orderBy, order]);
}

type Invert = '' | '-';

type SortKey<T> = T extends object
  ? `${Invert}${Extract<keyof T, string>}`
  : T extends string | number | boolean
  ? T
  : never;

type SortFn<T> = (x: T) => boolean | string | number | undefined | null;

type AnySortKey<T> = SortKey<T> | SortFn<T> | typeof sortSelf;

export function sorted<T>(
  collection: T[],
  keys: AnySortKey<T>[] | AnySortKey<T> = []
) {
  const sort = createSorter<T>(keys);
  return sort(collection);
}

const defaultCompare = (a: any, b: any) => {
  return a > b;
};

export const sortSelf = Symbol();

export function createSorter<T>(
  sortKeys: AnySortKey<T>[] | AnySortKey<T>,
  compare = defaultCompare
) {
  const keys = toArray(sortKeys);
  return function sort(items: T[]) {
    return items.slice().sort((a, b) => {
      if (keys.length === 0) {
        return compare(a, b) ? 1 : -1;
      }
      for (const key of keys) {
        if (key === sortSelf) {
          if (compare(a, b)) {
            return 1;
          }
          if (compare(b, a)) {
            return -1;
          }
        }
        if (typeof key === 'function') {
          if (compare(key(a), key(b))) {
            return 1;
          } else if (compare(key(b), key(a))) {
            return -1;
          }
          continue;
        }
        if (typeof key === 'string') {
          if (
            a == null ||
            b == null ||
            typeof a !== 'object' ||
            typeof b !== 'object'
          ) {
            continue;
          }
          const descending = key.charAt(0) === '-';
          const actualKey = (descending ? key.slice(1) : key) as keyof T;
          if (compare(a[actualKey], b[actualKey])) {
            return descending ? 1 : -1;
          } else if (compare(b[actualKey], a[actualKey])) {
            return descending ? -1 : 1;
          }
        }
      }
      return 0;
    });
  };
}

interface TableSortingOptions {
  multi?: boolean;
}

export function createTableSorting<T extends Record<string, any>>({
  multi = true
}: TableSortingOptions = {}) {
  type Action = {
    column: keyof T | null;
    shiftKey: boolean;
  };
  function sortReducer(state: SortKey<T>[], action: Action) {
    if (action.column == null) {
      return [];
    }

    const reverseColumn = `-${String(action.column)}` as SortKey<T>;

    if (state.includes(reverseColumn)) {
      return state.filter(x => x !== reverseColumn);
    }

    if (state.includes(action.column as SortKey<T>)) {
      return state.map(x => {
        if (x === action.column) {
          return reverseColumn;
        }
        return x;
      });
    }

    if (!multi || !action.shiftKey) {
      return [action.column as SortKey<T>];
    }

    return state.concat([action.column as SortKey<T>]);
  }

  return function useSorting(initialSortingColumns: SortKey<T>[] = []) {
    const [sortColumns, onSortColumnClick] = React.useReducer(
      sortReducer,
      initialSortingColumns
    );

    const _sorted = React.useMemo(() => {
      return createSorter<T>(sortColumns);
    }, [sortColumns]);

    function renderSortingColumnArrow(column: keyof T) {
      const showPrio = sortColumns.length > 1;
      let index;
      if ((index = sortColumns.indexOf(column as any)) > -1) {
        return (
          <>
            <IoIosArrowUp />{' '}
            {showPrio && (
              <sup className={styles.sortPrioIndicator}>{index + 1}</sup>
            )}
          </>
        );
      } else if (
        (index = sortColumns.indexOf(`-${String(column)}` as SortKey<T>)) > -1
      ) {
        return (
          <>
            <IoIosArrowDown />{' '}
            {showPrio && (
              <sup className={styles.sortPrioIndicator}>{index + 1}</sup>
            )}
          </>
        );
      }
      return null;
    }

    function renderSortColumnLabel(
      column: Exclude<keyof T, symbol>,
      label?: React.ReactNode
    ) {
      return (
        <span>
          {label == null ? column : label} {renderSortingColumnArrow(column)}
        </span>
      );
    }

    function getSortingColumnHeaderProps(
      column: Exclude<keyof T, symbol>,
      label?: React.ReactNode
    ) {
      return {
        ['data-sortable']: true,
        onClick: (e: React.MouseEvent<HTMLTableCellElement>) => {
          onSortColumnClick({ column, shiftKey: e.shiftKey });
        },
        children: renderSortColumnLabel(column, label)
      };
    }

    return {
      sortColumns,
      onSortColumnClick,
      sorted: _sorted,
      renderSortColumnLabel,
      renderSortingColumnArrow,
      getSortingColumnHeaderProps
    };
  };
}
