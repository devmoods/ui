import styles from './Table.module.scss';

import { compareAsc, isDate } from 'date-fns';
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type AriaAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { HiChevronUpDown, HiArrowDown, HiArrowUp } from 'react-icons/hi2';

import { useLocale } from '../LocaleProvider';
import { useText } from '../useText';
import { toArray } from '../utils';
import { VisuallyHidden } from '../VisuallyHidden';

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

/**
 * A compare function for `createSorter` that orders text with the given
 * collator, for example `new Intl.Collator('nb')`.
 */
export const createCompare =
  (collator: Intl.Collator) =>
  (a: unknown, b: unknown): number => {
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

// The runtime's language. Same order as localeCompare, but much faster when
// sorting many strings.
const defaultCompare = createCompare(new Intl.Collator());

// The language for tables without a LocaleProvider. A fixed one, so the
// server and the browser put the rows in the same order.
const fallbackLocale = 'en';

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
      if (Object.hasOwn(getters, actualKey)) {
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
  /** The sort columns to start with, when the hook holds the state. */
  initialSortingColumns?: SortKey<T>[];
  /**
   * The sort columns, when you hold the state yourself (controlled). For
   * example in the URL, or to send to an API that sorts on the server.
   */
  sortColumns?: SortKey<T>[];
  /** Runs with the new sort columns when the user sorts. */
  onSortChange?: (sortColumns: SortKey<T>[]) => void;
  context?: SortingContext | undefined;
}

const noColumns = [] as SortKey<any>[];

export function useSorting<T extends Record<string, any>, SortingContext = any>(
  config: TableSortingConfig<T, SortingContext>,
  options: UseSortingOptions<T, SortingContext> = {},
) {
  const t = useText();
  const locale = useLocale() ?? fallbackLocale;
  const compare = useMemo(
    () => createCompare(new Intl.Collator(locale)),
    [locale],
  );

  const [ownSortColumns, setOwnSortColumns] = useState(
    options.initialSortingColumns ?? noColumns,
  );
  const isControlled = options.sortColumns !== undefined;
  const sortColumns = options.sortColumns ?? ownSortColumns;
  const { sortReducer } = config;
  const { onSortChange } = options;

  // The hook's own sort columns, also the ones React has not rendered yet,
  // so toggles right after each other all count. Only toggleSortColumn
  // changes them, so this is always the latest value.
  const queuedOwnSortColumns = useRef(ownSortColumns);
  // In controlled mode, the parent decides. Changes in the current event
  // count until it has rendered, but a change it ignores is dropped.
  const pendingControlled = useRef<SortKey<T>[] | null>(null);

  const toggleSortColumn = useCallback(
    (action: SortAction<T>) => {
      let next: SortKey<T>[];
      if (isControlled) {
        next = sortReducer(pendingControlled.current ?? sortColumns, action);
        if (pendingControlled.current == null) {
          queueMicrotask(() => {
            pendingControlled.current = null;
          });
        }
        pendingControlled.current = next;
      } else {
        next = sortReducer(queuedOwnSortColumns.current, action);
        queuedOwnSortColumns.current = next;
        setOwnSortColumns(next);
      }
      onSortChange?.(next);
    },
    [sortReducer, sortColumns, isControlled, onSortChange],
  );

  const _sorted = useMemo(() => {
    return createSorter<T>(sortColumns, config.keys, options.context, compare);
  }, [sortColumns, config.keys, options.context, compare]);

  function getDirection(column: keyof T) {
    let index;
    if ((index = sortColumns.indexOf(column as SortKey<T>)) > -1) {
      return { direction: 'asc' as const, index };
    }
    if (
      (index = sortColumns.indexOf(`-${String(column)}` as SortKey<T>)) > -1
    ) {
      return { direction: 'desc' as const, index };
    }
    return { direction: null, index: -1 };
  }

  function renderSortingColumnArrow(column: keyof T) {
    const { direction, index } = getDirection(column);
    const showPrio = sortColumns.length > 1;
    return (
      <TableSortingArrow
        direction={direction}
        priority={direction != null && showPrio ? index + 1 : null}
      />
    );
  }

  function renderSortColumnLabel(
    column: Exclude<keyof T, symbol>,
    label?: ReactNode,
    hiddenText?: string,
  ) {
    return (
      <>
        {label == null ? column : label}
        {/* A span: a button may only hold inline content. */}
        {hiddenText && (
          <>
            {' '}
            <VisuallyHidden as="span">{hiddenText}</VisuallyHidden>
          </>
        )}{' '}
        {renderSortingColumnArrow(column)}
      </>
    );
  }

  // The header holds a button, so sorting works with the keyboard and
  // screen readers. The button covers the whole cell, so a click anywhere
  // in the header sorts, like before.
  function getThProps(column: Exclude<keyof T, symbol>, label?: ReactNode) {
    const { direction, index } = getDirection(column);
    // Only the first sort column gets aria-sort, as ARIA wants one at a time.
    // The others say their direction and priority in hidden text.
    let ariaSort: AriaAttributes['aria-sort'];
    let hiddenText: string | undefined;
    if (index === 0) {
      ariaSort = direction === 'asc' ? 'ascending' : 'descending';
    } else if (index > 0) {
      hiddenText = t(
        direction === 'asc' ? 'tableSort.ascending' : 'tableSort.descending',
        { priority: index + 1 },
      );
    }
    return {
      ['data-sortable']: true,
      'aria-sort': ariaSort,
      children: (
        <button
          type="button"
          className={styles.sortButton}
          onClick={(e: MouseEvent<HTMLButtonElement>) => {
            toggleSortColumn({ column, shiftKey: e.shiftKey });
          }}
        >
          {renderSortColumnLabel(column, label, hiddenText)}
        </button>
      ),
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
    return <HiChevronUpDown className="dmk-text-muted" aria-hidden />;
  }

  return (
    <>
      {direction === 'asc' ? (
        <HiArrowUp aria-hidden />
      ) : (
        <HiArrowDown aria-hidden />
      )}{' '}
      {priority != null && (
        <sup className={styles.sortPrioIndicator} aria-hidden>
          {priority}
        </sup>
      )}
    </>
  );
}
