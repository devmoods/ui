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

// The collator of each compare function made by `createCompare`. The
// sorter uses it to compare prepared values, which is much faster.
const collators = new WeakMap<object, Intl.Collator>();

/**
 * A compare function for `createSorter` that orders text with the given
 * collator, for example `new Intl.Collator('nb')`.
 */
export const createCompare = (collator: Intl.Collator) => {
  const compare = (a: unknown, b: unknown): number => {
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
  collators.set(compare, collator);
  return compare;
};

// The runtime's language. Same order as localeCompare, but much faster when
// sorting many strings.
const defaultCompare = createCompare(new Intl.Collator());

// The language for tables without a LocaleProvider. A fixed one, so the
// server and the browser put the rows in the same order.
const fallbackLocale = 'en';

export const sortSelf = Symbol();

const MISSING = -1;
const TEXT = 3;
const OTHER = 4;

/**
 * The sort values of all items, read once. Each item has `slots` values:
 * for each key, as many as the longest list a sort function returned. A
 * value is a rank (its type, or MISSING), and a number or a text to compare
 * within the rank. With a compare function not made by `createCompare`, the
 * values are kept as they are in `raw`.
 */
interface Prepared<T> {
  items: T[];
  slots: number;
  descending: boolean[];
  ranks: Int8Array;
  numbers: Float64Array;
  texts: (string | undefined)[];
  raw: unknown[] | null;
  compare: (a: unknown, b: unknown) => number;
}

function prepareValue<T>(prepared: Prepared<T>, at: number, value: unknown) {
  if (isMissing(value)) {
    prepared.ranks[at] = MISSING;
    return;
  }
  if (prepared.raw) {
    prepared.ranks[at] = 0;
    prepared.raw[at] = value;
    return;
  }
  const rank = typeRank(value);
  prepared.ranks[at] = rank;
  if (rank === TEXT) {
    prepared.texts[at] = value as string;
  } else if (rank === OTHER) {
    prepared.texts[at] = String(value);
  } else if (isDate(value)) {
    prepared.numbers[at] = value.getTime();
  } else {
    prepared.numbers[at] = Number(value);
  }
}

// True when both hold the same items with the same values, so they sort
// to the same order. Only for values prepared with a compare function from
// `createCompare`, as `raw` values are not compared.
function isSamePrepared<T>(a: Prepared<T>, b: Prepared<T>) {
  if (
    a.items.length !== b.items.length ||
    a.slots !== b.slots ||
    a.compare !== b.compare ||
    a.descending.join() !== b.descending.join()
  ) {
    return false;
  }
  for (let i = 0; i < a.items.length; i++) {
    if (a.items[i] !== b.items[i]) {
      return false;
    }
  }
  for (let i = 0; i < a.ranks.length; i++) {
    const rank = a.ranks[i];
    if (rank !== b.ranks[i]) {
      return false;
    }
    if (rank === TEXT || rank === OTHER) {
      if (a.texts[i] !== b.texts[i]) {
        return false;
      }
    } else if (rank !== MISSING && !Object.is(a.numbers[i], b.numbers[i])) {
      return false;
    }
  }
  return true;
}

// Gives each text in the first sort value a number in collator order, so
// the sort compares numbers. Sorting the distinct texts once needs far
// fewer collator calls than comparing texts in every comparison, as many
// rows share a text. The numbers of the last sort are used again when they
// cover all the texts, like when the sort direction changes, or a filter
// leaves fewer rows. Returns the numbers it used.
function rankTexts<T>(
  prepared: Prepared<T>,
  compareText: (a: string, b: string) => number,
  known: Map<string, number> | null,
): Map<string, number> | null {
  const { ranks, texts, numbers, slots } = prepared;
  const isText = (i: number) => ranks[i] === TEXT || ranks[i] === OTHER;

  let textRanks = known;
  for (let i = 0; textRanks && i < ranks.length; i += slots) {
    if (isText(i) && !textRanks.has(texts[i]!)) {
      textRanks = null;
    }
  }

  if (!textRanks) {
    const distinct = new Set<string>();
    for (let i = 0; i < ranks.length; i += slots) {
      if (isText(i)) {
        distinct.add(texts[i]!);
      }
    }
    if (distinct.size === 0) {
      return known;
    }
    const sortedTexts = Array.from(distinct).sort(compareText);
    textRanks = new Map<string, number>();
    let rank = 0;
    for (let i = 0; i < sortedTexts.length; i++) {
      // Texts the collator sees as equal get the same number.
      if (i > 0 && compareText(sortedTexts[i - 1], sortedTexts[i]) !== 0) {
        rank++;
      }
      textRanks.set(sortedTexts[i], rank);
    }
  }

  for (let i = 0; i < ranks.length; i += slots) {
    if (isText(i)) {
      numbers[i] = textRanks.get(texts[i]!)!;
    }
  }
  return textRanks;
}

function createPreparedSorter<T>(
  sortKeys: AnySortKey<T>[] | AnySortKey<T>,
  getters: { [key in keyof T]?: (v: T, context: any) => unknown } = {},
  sortingContext: any = undefined,
  compare: (a: unknown, b: unknown) => number = defaultCompare,
) {
  const keys = toArray(sortKeys);
  const collator = collators.get(compare);
  // `compare` of a collator is a getter, so read it once.
  const compareText = collator?.compare;

  // A function to read the value of a key from an item. Only a sort
  // function can give a list of values.
  const readers = keys.map((key): ((item: T) => unknown) => {
    if (typeof key === 'function') {
      return key;
    }
    if (typeof key !== 'string') {
      return (item) => item;
    }
    const actualKey = (key.at(0) === '-' ? key.slice(1) : key) as keyof T;
    const getter = Object.hasOwn(getters, actualKey)
      ? getters[actualKey]
      : null;
    return (item) => {
      if (typeof item !== 'object' || item == null) {
        return item;
      }
      if (getter !== null) {
        return getter?.(item, sortingContext);
      }
      return item[actualKey];
    };
  });
  const isList = keys.map((key) => typeof key === 'function');

  const keyDescending = keys.map(
    (key) => typeof key === 'string' && key.at(0) === '-',
  );

  function prepare(items: T[]): Prepared<T> {
    const n = items.length;
    // Read the values of each item once, instead of in every comparison.
    const values = readers.map((read) => items.map(read));
    const widths = values.map((list, k) =>
      isList[k]
        ? list.reduce<number>(
            (max, v) => Math.max(max, Array.isArray(v) ? v.length : 1),
            0,
          )
        : 1,
    );
    const slots = widths.reduce((sum, width) => sum + width, 0);
    const descending = keys.flatMap((_, k) =>
      Array<boolean>(widths[k]).fill(keyDescending[k]),
    );
    const prepared: Prepared<T> = {
      items,
      slots,
      descending,
      ranks: new Int8Array(n * slots),
      numbers: new Float64Array(n * slots),
      texts: [],
      raw: collator ? null : [],
      compare,
    };
    let offset = 0;
    for (let k = 0; k < keys.length; k++) {
      const list = values[k];
      for (let i = 0; i < n; i++) {
        const value = list[i];
        for (let v = 0; v < widths[k]; v++) {
          // A shorter list counts as missing values at the end. `null` from
          // a sort function is one missing value.
          prepareValue(
            prepared,
            i * slots + offset + v,
            isList[k] && Array.isArray(value)
              ? value[v]
              : v === 0
                ? value
                : null,
          );
        }
      }
      offset += widths[k];
    }
    return prepared;
  }

  /**
   * Sorts the prepared items. `textRanks` holds the numbers given to texts
   * in an earlier sort with the same compare function, and is updated.
   */
  function order(
    prepared: Prepared<T>,
    textRanks: { current: Map<string, number> | null } = { current: null },
  ): T[] {
    const { items, slots, descending, ranks, numbers, texts, raw } = prepared;
    if (compareText) {
      textRanks.current = rankTexts(prepared, compareText, textRanks.current);
    }
    const indexes = Array<number>(items.length);
    for (let i = 0; i < items.length; i++) {
      indexes[i] = i;
    }

    indexes.sort((a, b) => {
      const offsetA = a * slots;
      const offsetB = b * slots;
      for (let s = 0; s < slots; s++) {
        const rankA = ranks[offsetA + s];
        const rankB = ranks[offsetB + s];

        // Always put missing values last, regardless of sort direction.
        if (rankA === MISSING || rankB === MISSING) {
          if (rankA === rankB) {
            continue;
          }
          return rankA === MISSING ? 1 : -1;
        }

        let equality: number;
        if (raw) {
          equality = compare(raw[offsetA + s], raw[offsetB + s]);
        } else if (rankA !== rankB) {
          equality = rankA - rankB;
        } else if (s > 0 && (rankA === TEXT || rankA === OTHER)) {
          const textA = texts[offsetA + s]!;
          const textB = texts[offsetB + s]!;
          equality = textA === textB ? 0 : compareText!(textA, textB);
        } else {
          const numberA = numbers[offsetA + s];
          const numberB = numbers[offsetB + s];
          equality = numberA < numberB ? -1 : numberA > numberB ? 1 : 0;
        }

        if (equality !== 0) {
          return descending[s] ? -equality : equality;
        }
      }
      // Equal items keep their order.
      return a - b;
    });

    return indexes.map((index) => items[index]);
  }

  return { keys, prepare, order };
}

export function createSorter<T>(
  sortKeys: AnySortKey<T>[] | AnySortKey<T>,
  getters: { [key in keyof T]?: (v: T, context: any) => unknown } = {},
  sortingContext: any = undefined,
  compare = defaultCompare,
) {
  const { keys, prepare, order } = createPreparedSorter(
    sortKeys,
    getters,
    sortingContext,
    compare,
  );

  return function sort(items: T[]) {
    if (keys.length === 0) {
      return items.slice().sort(compare);
    }
    return order(prepare(items));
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

  // The last sort. When the items and their sort values are the same, the
  // order is too, so it is used again. That happens on every render where
  // only the identity of the keys or the context is new, like with columns
  // written inline. Reading the values costs far less than sorting them.
  const [lastSort] = useState<{
    current: {
      prepared: Prepared<T>;
      result: T[];
      textRanks: { current: Map<string, number> | null };
    } | null;
  }>(() => ({ current: null }));

  const _sorted = useMemo(() => {
    const { keys, prepare, order } = createPreparedSorter<T>(
      sortColumns,
      config.keys,
      options.context,
      compare,
    );
    return (items: T[]) => {
      if (keys.length === 0) {
        return items.slice().sort(compare);
      }
      const prepared = prepare(items);
      const last = lastSort.current;
      if (!last || !isSamePrepared(last.prepared, prepared)) {
        // The text numbers only hold for the same collator.
        const textRanks =
          last?.prepared.compare === compare
            ? last.textRanks
            : { current: null };
        const result = order(prepared, textRanks);
        lastSort.current = { prepared, result, textRanks };
      }
      // A copy, so a caller that changes the list does not change the cache.
      return lastSort.current!.result.slice();
    };
  }, [sortColumns, config.keys, options.context, compare, lastSort]);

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
