import styles from './Table.module.scss';

import { compareAsc, isDate } from 'date-fns';
import { useMemo, useReducer, type ReactNode, type MouseEvent } from 'react';
import { HiChevronUpDown, HiArrowDown, HiArrowUp } from 'react-icons/hi2';

import { toArray } from '../utils';

export type TableOrder = 'desc' | 'asc';

type Invert = '' | '-';

export type SortKey<T> = T extends object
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

// Missing values are sorted last. NaN and invalid dates count as missing,
// as they cannot be compared to anything.
const isMissing = (value: unknown) =>
  value == null ||
  (typeof value === 'number' && Number.isNaN(value)) ||
  (isDate(value) && Number.isNaN(value.getTime()));

// Values of different types are ordered by type, so the order is the same
// no matter how the items start out.
const typeRank = (value: unknown) => {
  if (typeof value === 'boolean') {
    return 0;
  }
  if (typeof value === 'number') {
    return 1;
  }
  if (isDate(value)) {
    return 2;
  }
  if (typeof value === 'string') {
    return 3;
  }
  return 4;
};

// Same order as localeCompare, but much faster when sorting many strings.
const collator = new Intl.Collator();

const defaultCompare = (a: unknown, b: unknown): number => {
  if (isMissing(a) && isMissing(b)) {
    return 0;
  }

  if (isMissing(a)) {
    return -1;
  }

  if (isMissing(b)) {
    return 1;
  }

  const rankA = typeRank(a);
  const rankB = typeRank(b);
  if (rankA !== rankB) {
    return rankA - rankB;
  }

  if (typeof a === 'string' && typeof b === 'string') {
    return collator.compare(a, b);
  }

  if (isDate(a) && isDate(b)) {
    return compareAsc(a, b);
  }

  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }

  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return a === b ? 0 : a ? 1 : -1;
  }

  return collator.compare(String(a), String(b));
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

  const descending = keys.map(
    (key) => typeof key === 'string' && key.at(0) === '-',
  );

  return function sort(items: T[]) {
    if (keys.length === 0) {
      return items.slice().sort(compare);
    }

    // Read the values of each item once, instead of in every comparison.
    const rows = items.map((item) => ({
      item,
      values: keys.map((key) => getValueForKey(key, item)),
    }));

    rows.sort((a, b) => {
      for (let k = 0; k < keys.length; k++) {
        const valuesA = a.values[k];
        const valuesB = b.values[k];

        for (let i = 0; i < valuesA.length; i++) {
          const valueA = valuesA[i];
          const valueB = valuesB[i];

          // Always put nulls last, regardless of sort direction

          if (isMissing(valueA) && isMissing(valueB)) {
            continue;
          }
          if (isMissing(valueA)) {
            return 1;
          }
          if (isMissing(valueB)) {
            return -1;
          }

          const equality = compare(valueA, valueB);
          if (equality !== 0) {
            return descending[k] ? equality * -1 : equality;
          }
        }
      }

      return 0;
    });

    return rows.map((row) => row.item);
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

export interface TableSortingConfig<
  T extends Record<string, any>,
  SortingContext = any,
> {
  multi: boolean;
  keys?: { [key in keyof T]?: (value: T, context: SortingContext) => unknown };
  sortReducer: (state: SortKey<T>[], action: SortAction<T>) => SortKey<T>[];
}

export function createTableSorting<
  T extends Record<string, any>,
  SortingContext = any,
>({
  multi = true,
  keys,
}: TableSortingOptions<T, SortingContext> = {}): TableSortingConfig<
  T,
  SortingContext
> {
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

  return { multi, keys, sortReducer };
}

interface UseSortingOptions<
  T extends Record<string, any>,
  SortingContext = any,
> {
  initialSortingColumns?: SortKey<T>[];
  context?: SortingContext | undefined;
}

const noColumns = [] as SortKey<any>[];

export function useSorting<T extends Record<string, any>, SortingContext = any>(
  config: TableSortingConfig<T, SortingContext>,
  options: UseSortingOptions<T, SortingContext> = {},
) {
  const [sortColumns, toggleSortColumn] = useReducer(
    config.sortReducer,
    options.initialSortingColumns ?? noColumns,
  );

  const _sorted = useMemo(() => {
    return createSorter<T>(sortColumns, config.keys, options.context);
  }, [sortColumns, config.keys, options.context]);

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

  function getThProps(column: Exclude<keyof T, symbol>, label?: ReactNode) {
    return {
      ['data-sortable']: true,
      onClick: (e: MouseEvent<HTMLTableCellElement>) => {
        toggleSortColumn({ column, shiftKey: e.shiftKey });
      },
      children: renderSortColumnLabel(column, label),
    };
  }

  return {
    sortColumns,
    toggleSortColumn,
    sorted: _sorted,
    getThProps,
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
