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

import { intlLocales } from '../languageTag';
import { useLocale } from '../LocaleProvider';
import { useText } from '../useText';
import { toArray } from '../utils';
import { VisuallyHidden } from '../VisuallyHidden';

export type TableOrder = 'desc' | 'asc';

// oxlint-disable-next-line typescript/no-explicit-any -- `unknown` does not take a row typed as an interface
type AnyRow = Record<string, any>;

// What an app passes on to its own sort functions.
// oxlint-disable-next-line typescript/no-explicit-any -- apps give the type in their sort functions
type AnyContext = any;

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
      // Not `a - b`, which is NaN for two equal infinite numbers.
      return a < b ? -1 : a > b ? 1 : 0;
    }

    if (typeof a === 'boolean' && typeof b === 'boolean') {
      return a === b ? 0 : a ? 1 : -1;
    }

    return collator.compare(String(a), String(b));
  };
  collators.set(compare, collator);
  return compare;
};

// English, not the language of the machine, so the server and the browser
// put the rows in the same order. Same order as localeCompare in English,
// but much faster when sorting many strings.
const defaultCompare = createCompare(new Intl.Collator(intlLocales(undefined)));

export const sortSelf = Symbol();

const MISSING = -1;
const TEXT = 3;
const OTHER = 4;

/**
 * The sort values of all items, read once, with one value per key. A value
 * is a rank (its type, or MISSING), and a number, a text or (for other
 * types) the value itself, to compare within the rank.
 *
 * Two cases keep the values as they are, in `raw`: a compare function not
 * made by `createCompare`, and a sort function that gave a list of values.
 * Those are compared one pair at a time, and a list takes no more room
 * than its own values.
 */
interface Prepared<T> {
  /** A copy of the items, so a later change to the caller's list is seen. */
  items: T[];
  /** The indexes of the items, without the holes of a sparse list. */
  present: number[];
  slots: number;
  descending: boolean[];
  ranks: Int8Array;
  numbers: Float64Array;
  texts: (string | undefined)[];
  others: unknown[];
  hasOthers: boolean;
  raw: unknown[] | null;
  compare: (a: unknown, b: unknown) => number;
}

function prepareValue<T>(prepared: Prepared<T>, at: number, value: unknown) {
  if (isMissing(value)) {
    prepared.ranks[at] = MISSING;
    return;
  }
  const rank = typeRank(value);
  prepared.ranks[at] = rank;
  if (rank === TEXT) {
    prepared.texts[at] = value as string;
  } else if (rank === OTHER) {
    // Turned into text only when two of them are compared (once each), as
    // some values, like objects without a prototype, can not be.
    prepared.others[at] = value;
    prepared.hasOthers = true;
  } else if (isDate(value)) {
    prepared.numbers[at] = value.getTime();
  } else {
    prepared.numbers[at] = Number(value);
  }
}

// True when both hold the same items with the same values, so they sort
// to the same order. Values kept as they are, and other types, can change
// without a new identity, so they are never the same.
function isSamePrepared<T>(a: Prepared<T>, b: Prepared<T>) {
  if (
    a.raw ||
    b.raw ||
    a.hasOthers ||
    b.hasOthers ||
    a.items.length !== b.items.length ||
    a.present.length !== b.present.length ||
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
    if (rank === TEXT) {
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
  const { ranks, texts, numbers, slots, present } = prepared;

  let textRanks = known;

  for (let p = 0; textRanks && p < present.length; p++) {
    const at = present[p] * slots;
    if (ranks[at] === TEXT && !textRanks.has(texts[at]!)) {
      textRanks = null;
    }
  }

  if (!textRanks) {
    const distinct = new Set<string>();

    for (let p = 0; p < present.length; p++) {
      const at = present[p] * slots;
      if (ranks[at] === TEXT) {
        distinct.add(texts[at]!);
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

  for (let p = 0; p < present.length; p++) {
    const at = present[p] * slots;
    if (ranks[at] === TEXT) {
      numbers[at] = textRanks.get(texts[at]!)!;
    }
  }
  return textRanks;
}

// Compares two values kept as they are. A list from a sort function, like
// [name, age], is compared value by value, and a shorter list counts as
// missing values at the end. Missing values are last in both directions.
function compareRawValues(
  valueA: unknown,
  valueB: unknown,
  isList: boolean,
  descending: boolean,
  compare: (a: unknown, b: unknown) => number,
) {
  const listA = isList && Array.isArray(valueA);
  const listB = isList && Array.isArray(valueB);
  const length = Math.max(
    listA ? (valueA as unknown[]).length : 1,
    listB ? (valueB as unknown[]).length : 1,
  );

  for (let i = 0; i < length; i++) {
    const a = listA ? (valueA as unknown[])[i] : i === 0 ? valueA : null;
    const b = listB ? (valueB as unknown[])[i] : i === 0 ? valueB : null;
    if (isMissing(a) || isMissing(b)) {
      if (isMissing(a) && isMissing(b)) {
        continue;
      }
      return isMissing(a) ? 1 : -1;
    }
    const equality = compare(a, b);
    if (equality !== 0) {
      return descending ? -equality : equality;
    }
  }
  return 0;
}

function createPreparedSorter<T>(
  sortKeys: AnySortKey<T>[] | AnySortKey<T>,
  getters: { [key in keyof T]?: (v: T, context: AnyContext) => unknown } = {},
  sortingContext: unknown = undefined,
  compare: (a: unknown, b: unknown) => number = defaultCompare,
) {
  // A copy, so the keys and the readers below always match.
  const keys = toArray(sortKeys).slice();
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

  const descending = keys.map(
    (key) => typeof key === 'string' && key.at(0) === '-',
  );

  function prepare(source: T[]): Prepared<T> {
    const items = source.slice();
    const n = items.length;
    const slots = keys.length;
    const present: number[] = [];

    for (let i = 0; i < n; i++) {
      if (i in items) {
        present.push(i);
      }
    }

    // Read the values of each item once, instead of in every comparison.
    // Only the item goes to a sort function, not the index of a loop.
    const values = Array<unknown>(n * slots);
    let lists = false;

    for (let k = 0; k < slots; k++) {
      const read = readers[k];

      for (let p = 0; p < present.length; p++) {
        const value = read(items[present[p]]);
        values[present[p] * slots + k] = value;
        if (isList[k] && Array.isArray(value)) {
          lists = true;
        }
      }
    }

    const prepared: Prepared<T> = {
      items,
      present,
      slots,
      descending,
      ranks: new Int8Array(n * slots),
      numbers: new Float64Array(n * slots),
      texts: [],
      others: [],
      hasOthers: false,
      raw: null,
      compare,
    };
    if (lists || !collator) {
      prepared.raw = values;
      return prepared;
    }
    for (let p = 0; p < present.length; p++) {
      const at = present[p] * slots;

      for (let k = 0; k < slots; k++) {
        prepareValue(prepared, at + k, values[at + k]);
      }
    }
    return prepared;
  }

  /**
   * Sorts the prepared items. `textRanks` holds the numbers given to texts
   * in an earlier sort with the same compare function, and is updated.
   * Holes in a sparse list stay at the end, like with `Array.sort`.
   */
  function order(
    prepared: Prepared<T>,
    textRanks: { current: Map<string, number> | null } = { current: null },
  ): T[] {
    const { items, present, slots, ranks, numbers, texts, others, raw } =
      prepared;
    // Values of other types as text, made the first time each is compared.
    const otherTexts: string[] = [];
    const otherText = (at: number) => (otherTexts[at] ??= String(others[at]));

    if (compareText && !raw) {
      textRanks.current = rankTexts(prepared, compareText, textRanks.current);
    }
    const indexes = present.slice();

    indexes.sort((a, b) => {
      const offsetA = a * slots;
      const offsetB = b * slots;

      for (let s = 0; s < slots; s++) {
        if (raw) {
          const result = compareRawValues(
            raw[offsetA + s],
            raw[offsetB + s],
            isList[s],
            descending[s],
            compare,
          );
          if (result !== 0) {
            return result;
          }
          continue;
        }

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
        if (rankA !== rankB) {
          equality = rankA - rankB;
        } else if (rankA === OTHER) {
          equality = compareText!(
            otherText(offsetA + s),
            otherText(offsetB + s),
          );
        } else if (s > 0 && rankA === TEXT) {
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

    const result = Array<T>(items.length);

    for (let i = 0; i < indexes.length; i++) {
      result[i] = items[indexes[i]];
    }
    return result;
  }

  return { keys, prepare, order };
}

export function createSorter<T>(
  sortKeys: AnySortKey<T>[] | AnySortKey<T>,
  getters: { [key in keyof T]?: (v: T, context: AnyContext) => unknown } = {},
  sortingContext: unknown = undefined,
  compare = defaultCompare,
) {
  return function sort(items: T[]) {
    // Made on each call, as the caller may change the list of keys.
    const { keys, prepare, order } = createPreparedSorter(
      sortKeys,
      getters,
      sortingContext,
      compare,
    );
    if (keys.length === 0) {
      return items.slice().sort(compare);
    }
    return order(prepare(items));
  };
}

interface TableSortingOptions<T extends AnyRow, C = AnyContext> {
  multi?: boolean;
  keys?: { [key in keyof T]?: (value: T, context: C) => unknown };
}

interface SortAction<T> {
  column: keyof T | null;
  shiftKey: boolean;
}

export interface TableSortingConfig<
  T extends AnyRow,
  SortingContext = AnyContext,
> {
  multi: boolean;
  keys?: { [key in keyof T]?: (value: T, context: SortingContext) => unknown };
  sortReducer: (state: SortKey<T>[], action: SortAction<T>) => SortKey<T>[];
}

export function createTableSorting<
  T extends AnyRow,
  SortingContext = AnyContext,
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

interface UseSortingOptions<T extends AnyRow, SortingContext = AnyContext> {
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

// oxlint-disable-next-line typescript/no-explicit-any -- makes `sortColumns` from `useSorting` an `any[]`, which apps can count on
const noColumns = [] as SortKey<any>[];

export function useSorting<T extends AnyRow, SortingContext = AnyContext>(
  config: TableSortingConfig<T, SortingContext>,
  options: UseSortingOptions<T, SortingContext> = {},
) {
  const t = useText();
  // Without a LocaleProvider, English, so the server and the browser put
  // the rows in the same order.
  const locale = useLocale();
  const compare = useMemo(
    () => createCompare(new Intl.Collator(intlLocales(locale))),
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
    if (keys.length === 0) {
      // Nothing to keep when the sort is off: let the last items go.
      lastSort.current = null;
    }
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
            if (!e.defaultPrevented) {
              toggleSortColumn({ column, shiftKey: e.shiftKey });
            }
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
