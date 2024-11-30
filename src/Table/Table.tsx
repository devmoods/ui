import { compareAsc, isDate } from 'date-fns';
import {
  useState,
  type HTMLProps,
  type MouseEvent,
  useCallback,
  useMemo,
  useReducer,
  type ReactNode,
  useRef,
  useLayoutEffect,
} from 'react';
import { HiChevronUpDown, HiArrowDown, HiArrowUp } from 'react-icons/hi2';

import styles from './Table.module.scss';
import { cx, toArray, useForkedRef } from '../utils';
import { VisuallyHidden } from '../VisuallyHidden';

export type TableOrder = 'desc' | 'asc';

export function TableContainer(props: HTMLProps<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={cx(styles.scrollableContainer, props.className)}
    />
  );
}

interface TableProps<T> extends HTMLProps<HTMLTableElement> {
  children?: ReactNode;
  loading?: boolean;
  renderHeaderRow: () => ReactNode;
  renderRow: (row: T, index: number) => ReactNode;
  items: T[] | null;
  footer?: ReactNode;
  caption?: ReactNode;
  columnWidthFixedAfterFirstRender?: boolean;
}

export function Table<T>({
  ref,
  renderHeaderRow,
  renderRow,
  items,
  caption,
  footer,
  columnWidthFixedAfterFirstRender = true,
  ...props
}: TableProps<T>) {
  const tableRef = useRef<HTMLTableElement>(null);
  const forkedRef = useForkedRef(ref, tableRef);
  const initialHeadings = useRef<string[]>(null);
  useLayoutEffect(() => {
    if (!columnWidthFixedAfterFirstRender) {
      return;
    }

    const headings = Array.from(tableRef.current?.querySelectorAll('th') ?? []);
    const widths = headings.map((h) => window.getComputedStyle(h).width);

    if (
      initialHeadings.current == null ||
      widths.length !== initialHeadings.current.length
    ) {
      initialHeadings.current = widths;
    }

    const hasChanged =
      JSON.stringify(widths) !== JSON.stringify(initialHeadings.current);

    if (initialHeadings.current && hasChanged) {
      for (let i = 0; i < headings.length; i++) {
        headings[i].style.width = initialHeadings.current[i];
      }
    }
  });
  return (
    <table
      ref={forkedRef}
      {...props}
      className={cx(styles.root, props.className)}
    >
      {caption && <VisuallyHidden as="caption">{caption}</VisuallyHidden>}
      <thead>{renderHeaderRow()}</thead>
      {items && items.length > 0 && (
        <tbody>{(items || []).map(renderRow)}</tbody>
      )}
      {footer != null && <tfoot>{footer}</tfoot>}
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
  initialOrder = 'desc',
}: UseTableOptions<T>) {
  const [limit, setLimit] = useState(initialLimit);
  const [page, setPage] = useState(initialPage);
  const [orderBy, setOrderBy] = useState<keyof T>(initialOrderBy);
  const [order, setOrder] = useState<TableOrder>(initialOrder);
  const offset = (page - 1) * limit;

  const onLimitChange = useCallback((newLimit: number) => {
    setLimit(newLimit);
    setPage(1);
  }, []);

  const onSort = useCallback(
    (column: keyof T) => {
      if (orderBy === column) {
        setOrder((prevOrder) => (prevOrder === 'asc' ? 'desc' : 'asc'));
      }

      setOrderBy(column);
      setPage(1);
    },
    [orderBy],
  );

  const onPageChange = useCallback((value: number) => {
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
    offset,
  };
}

export function useStaticTableData<T>(
  items: T[],
  {
    limit,
    offset,
    orderBy,
    order,
  }: {
    limit: number;
    offset: number;
    orderBy: keyof T;
    order: TableOrder;
  },
): { count: number; results: T[] } {
  return useMemo(() => {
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
      results: results.slice(offset, offset + limit),
    };
  }, [items, limit, offset, orderBy, order]);
}

type Invert = '' | '-';

type SortKey<T> = T extends object
  ? `${Invert}${Extract<keyof T, string>}`
  : T extends string | number | boolean
    ? T
    : never;

type ComparableValue = boolean | string | number | undefined | null | Date;

type SortFnReturnValue<T> = T extends object
  ? SortKey<T> | ComparableValue
  : ComparableValue;

type SortFn<T> = (x: T) => SortFnReturnValue<T> | SortFnReturnValue<T>[];

type AnySortKey<T> = SortKey<T> | SortFn<T> | typeof sortSelf;

export function sorted<T>(
  collection: T[],
  keys: AnySortKey<T>[] | AnySortKey<T> = [],
) {
  const sort = createSorter<T>(keys);
  return sort(collection);
}

const defaultCompare = (a: any, b: any) => {
  if (typeof a === 'string') {
    return a.localeCompare(b);
  }

  if (isDate(a)) {
    return compareAsc(a, b);
  }

  if (a < b) {
    return -1;
  }

  if (a > b) {
    return 1;
  }

  return 0;
};

export const sortSelf = Symbol();

export function createSorter<T>(
  sortKeys: AnySortKey<T>[] | AnySortKey<T>,
  getters: { [key in keyof T]?: (v: T, context: any) => unknown } = {},
  sortingContext: any = undefined,
  compare = defaultCompare,
) {
  const keys = toArray(sortKeys);

  const getValueForKey = (key: AnySortKey<T>, value: T) => {
    if (typeof key === 'function') {
      const values = toArray(key(value));
      return values;
    }

    if (key === sortSelf) {
      return [value];
    }

    if (typeof key === 'string' && typeof value === 'object' && value != null) {
      const actualKey = (key.at(0) === '-' ? key.slice(1) : key) as keyof T;
      if (actualKey in getters) {
        return [getters[actualKey]?.(value, sortingContext)];
      }
      return [value[actualKey]];
    }

    return [value];
  };

  return function sort(items: T[]) {
    return items.slice().sort((a, b) => {
      if (keys.length === 0) {
        return compare(a, b);
      }

      for (const key of keys) {
        const valuesA = getValueForKey(key, a);
        const valuesB = getValueForKey(key, b);

        for (let i = 0; i < valuesA.length; i++) {
          const valueA = valuesA[i];
          const valueB = valuesB[i];

          const equality = compare(valueA, valueB);
          if (equality !== 0) {
            const descending = typeof key === 'string' && key.at(0) === '-';
            return descending ? equality * -1 : equality;
          }
        }
      }

      return 0;
    });
  };
}

interface TableSortingOptions<T extends Record<string, any>, C = any> {
  multi?: boolean;
  keys?: { [key in keyof T]?: (value: T, context: C) => unknown };
}

interface SortAction<T> {
  column: keyof T | null;
  shiftKey: boolean;
}

export function createTableSorting<
  T extends Record<string, any>,
  SortingContext = any,
>({ multi = true, keys }: TableSortingOptions<T, SortingContext> = {}) {
  function sortReducer(
    state: SortKey<T>[],
    action: SortAction<T>,
  ): SortKey<T>[] {
    if (action.column == null) {
      return [];
    }

    const reverseColumn = `-${String(action.column)}` as SortKey<T>;

    if (state.includes(reverseColumn)) {
      return state.filter((x) => x !== reverseColumn);
    }

    if (state.includes(action.column as SortKey<T>)) {
      return state.map((x) => {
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

  return function useSorting(
    initialSortingColumns: SortKey<T>[] = [],
    sortingContext: SortingContext | undefined = undefined,
  ) {
    const [sortColumns, onSortColumnClick] = useReducer(
      sortReducer,
      initialSortingColumns,
    );

    const _sorted = useMemo(() => {
      return createSorter<T>(sortColumns, keys, sortingContext);
    }, [sortColumns, sortingContext]);

    function renderSortingColumnArrow(column: keyof T) {
      const showPrio = sortColumns.length > 1;
      let index;

      if ((index = sortColumns.indexOf(column as SortKey<T>)) > -1) {
        return (
          <TableSortingArrow
            direction="asc"
            priority={showPrio ? index + 1 : null}
          />
        );
      }

      if (
        (index = sortColumns.indexOf(`-${String(column)}` as SortKey<T>)) > -1
      ) {
        return (
          <TableSortingArrow
            direction="desc"
            priority={showPrio ? index + 1 : null}
          />
        );
      }

      return <TableSortingArrow />;
    }

    function renderSortColumnLabel(
      column: Exclude<keyof T, symbol>,
      label?: ReactNode,
    ) {
      return (
        <>
          {label == null ? column : label} {renderSortingColumnArrow(column)}
        </>
      );
    }

    function getSortingColumnHeaderProps(
      column: Exclude<keyof T, symbol>,
      label?: ReactNode,
    ) {
      return {
        ['data-sortable']: true,
        onClick: (e: MouseEvent<HTMLTableCellElement>) => {
          onSortColumnClick({ column, shiftKey: e.shiftKey });
        },
        children: renderSortColumnLabel(column, label),
      };
    }

    return {
      sortColumns,
      onSortColumnClick,
      sorted: _sorted,
      renderSortColumnLabel,
      renderSortingColumnArrow,
      getSortingColumnHeaderProps,
      getThProps: getSortingColumnHeaderProps,
    };
  };
}

interface TableSortingArrowProps {
  direction?: TableOrder | null;
  priority?: number | null;
}

function TableSortingArrow({ direction, priority }: TableSortingArrowProps) {
  if (direction == null) {
    return <HiChevronUpDown className="dmk-text-muted" />;
  }

  return (
    <>
      {direction === 'asc' ? <HiArrowUp /> : <HiArrowDown />}{' '}
      {priority != null && (
        <sup className={styles.sortPrioIndicator}>{priority}</sup>
      )}
    </>
  );
}
