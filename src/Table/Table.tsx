import styles from './Table.module.scss';

import {
  type HTMLProps,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
  useMemo,
} from 'react';

import {
  PaginationControls,
  usePaginationControls,
} from './PaginationControls';
import { createTableSorting, type SortKey, useSorting } from './sorting';

import { CircularProgress } from '../CircularProgress';
import { intlLocales } from '../languageTag';
import { Stack } from '../Layout';
import { useLocale } from '../LocaleProvider';
import { searchText } from '../searchText';
import { useSafeLayoutEffect } from '../useSafeLayoutEffect';
import { cx, useForkedRef } from '../utils';
import { VisuallyHidden } from '../VisuallyHidden';

export function TableContainer({
  tabIndex,
  ref: userRef,
  ...props
}: HTMLProps<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  const forkedRef = useForkedRef(userRef, ref);
  const [scrollable, setScrollable] = useState(false);

  // Only add a tab stop when the table actually overflows horizontally, so
  // tables that fit do not add an unnamed tab stop and SSR HTML stays unchanged.
  useEffect(() => {
    if (tabIndex !== undefined) {
      return;
    }
    const el = ref.current;
    /* v8 ignore next 3 -- the ref is set before effects run */
    if (!el) {
      return;
    }
    const update = () => setScrollable(el.scrollWidth > el.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.firstElementChild) {
      observer.observe(el.firstElementChild);
    }
    return () => observer.disconnect();
  }, [tabIndex]);

  return (
    <div
      {...props}
      ref={forkedRef}
      tabIndex={tabIndex ?? (scrollable ? 0 : undefined)}
      className={cx(styles.scrollableContainer, props.className)}
    />
  );
}

export interface TableProps<T> extends HTMLProps<HTMLTableElement> {
  children?: ReactNode;
  isPending?: boolean;
  renderHeaderRow: () => ReactNode;
  renderRow: (row: T, index: number) => ReactNode;
  renderEmpty?: ({ numColumns }: { numColumns: number }) => ReactNode;
  renderFooter?: ({ numColumns }: { numColumns: number }) => ReactNode;
  items: T[] | null;
  caption?: ReactNode;
  /**
   * The number of columns. When not given, the table counts the header
   * columns in the browser, with `colSpan` and `rowSpan`. Pass it to get
   * `colSpan` right in the server HTML.
   */
  numColumns?: number;
}

// Counts the columns in the header. A cell with `colSpan` counts as more
// columns, and a cell with `rowSpan` also takes a column in the rows below.
function countColumns(thead: HTMLTableSectionElement) {
  const rows = thead.rows;
  const fromAbove: number[] = new Array(rows.length).fill(0);
  let max = 0;
  for (let index = 0; index < rows.length; index++) {
    const cells = rows[index].cells;
    let count = fromAbove[index];
    for (let c = 0; c < cells.length; c++) {
      const { colSpan, rowSpan } = cells[c];
      count += colSpan;
      // rowSpan 0 means the cell goes down to the last row.
      const end =
        rowSpan === 0 ? rows.length : Math.min(rows.length, index + rowSpan);
      for (let below = index + 1; below < end; below++) {
        fromAbove[below] += colSpan;
      }
    }
    max = Math.max(max, count);
  }
  return max;
}

// Counts the header columns, and again when the header changes.
function useHeaderCellCount(
  tableRef: RefObject<HTMLTableElement | null>,
  enabled: boolean,
) {
  const [count, setCount] = useState(0);

  useSafeLayoutEffect(() => {
    const thead = tableRef.current?.tHead;
    if (!enabled || !thead) {
      return;
    }
    const update = () => setCount(countColumns(thead));
    update();
    const observer = new MutationObserver(update);
    observer.observe(thead, {
      childList: true,
      subtree: true,
      attributeFilter: ['colspan', 'rowspan'],
    });
    return () => observer.disconnect();
  }, [tableRef, enabled]);

  return count;
}

export function Table<T>({
  ref,
  isPending,
  renderHeaderRow,
  renderRow,
  renderEmpty,
  renderFooter,
  items,
  caption,
  numColumns: numColumnsProp,
  ...props
}: TableProps<T>) {
  const tableRef = useRef<HTMLTableElement>(null);
  const forkedRef = useForkedRef(ref, tableRef);

  const headerCellCount = useHeaderCellCount(tableRef, numColumnsProp == null);
  const numColumns = numColumnsProp ?? headerCellCount;

  return (
    <table
      ref={forkedRef}
      {...props}
      className={cx(styles.root, props.className)}
    >
      {caption && <VisuallyHidden as="caption">{caption}</VisuallyHidden>}
      <thead>{renderHeaderRow()}</thead>
      {items && items.length > 0 && <tbody>{items.map(renderRow)}</tbody>}
      <tfoot>
        {isPending && (
          <tr>
            <td data-align="center" colSpan={numColumns}>
              <Stack
                horizontal
                spacing="s"
                justifyContent="center"
                alignItems="center"
                style={{ height: 100 }}
              >
                <CircularProgress size={64} />
              </Stack>
            </td>
          </tr>
        )}
        {!isPending &&
          items &&
          items.length === 0 &&
          renderEmpty?.({ numColumns })}
        {renderFooter?.({ numColumns })}
      </tfoot>
    </table>
  );
}

export interface SmartTableDefinition<T extends object> {
  id: string;
  header: ReactNode;
  renderCell: (obj: T) => ReactNode;
  /**
   * The value to sort by. Without it, the column sorts by the field with
   * the same name as `id`. `false` makes the column not sortable.
   */
  sort?: ((obj: T) => unknown) | false;
  /**
   * The text `search` looks for in this column. Without it, the field with
   * the same name as `id`, when it is a text or a number. A number is
   * matched as plain digits, not as the cell shows it, so give a column
   * with a timestamp, an amount or a code its own text, or `false`, which
   * leaves the column out of the search.
   */
  search?: ((obj: T) => string | number | null | undefined) | false;
  /** Width in percent of the table. */
  width?: number;
  /** Text alignment of the header and the cells. Use `right` for numbers. */
  align?: 'left' | 'center' | 'right';
}

export interface SmartTableProps<T extends object> extends Omit<
  TableProps<T>,
  'renderHeaderRow' | 'renderRow' | 'numColumns'
> {
  /**
   * The React key of a row. By default the row's `id`. Rows without one,
   * or with a `null` or `undefined` id, get a key that follows the object.
   */
  getRowId?: (row: T) => number | string;
  columns?: SmartTableDefinition<T>[];
  /**
   * The items are sorted and paginated already, for example by an API.
   * The table shows them as they are, and only reports what the user picks
   * with `onSortChange`, `onPageChange` and `onLimitChange`.
   */
  manual?: boolean;
  /**
   * With `manual`: the number of items on all pages. Leave it out while it
   * is not known (`items={null}` or `isPending`), so the table keeps the
   * page the user picked.
   */
  total?: number;
  /** The current page, from 1, when you hold the state yourself. */
  page?: number;
  onPageChange?: (page: number) => void;
  /** Rows per page, when you hold the state yourself. */
  limit?: number;
  onLimitChange?: (limit: number) => void;
  /** The page sizes to pick from. The first one is the default. */
  limits?: number[];
  /**
   * The sort columns, when you hold the state yourself. A column id sorts
   * ascending, `-` before the id sorts descending, like `['-createdAt']`.
   * The first one sorts first. Shift and click to sort by more columns.
   */
  sortColumns?: string[];
  /** The sort columns to start with, when the table holds the state. */
  defaultSortColumns?: string[];
  onSortChange?: (sortColumns: string[]) => void;
  /**
   * Shows only the rows where a column holds this text, for example the
   * value of a `SearchInput`. Case and accents are ignored, so `cafe`
   * finds `Café`. A change goes back to page 1. With `manual`, the table
   * shows the items as they are: send the text to the server.
   */
  search?: string;
}

function useColumns<T extends object>(
  columns: SmartTableDefinition<T>[] | undefined,
  item: T | undefined,
): SmartTableDefinition<T>[] {
  return useMemo(() => {
    if (columns != null) {
      return columns;
    }

    if (!item) {
      return [];
    }

    return Object.keys(item).map((key) => ({
      id: key,
      header: key,
      renderCell: (row) => String((row as any)[key]),
      sort: (row) => (row as any)[key],
    }));
  }, [columns, item]);
}

// Rows without an id, or with a null or undefined id (like a draft row that
// is not saved yet), get a key that follows the object, also when sorted.
// Real ids get another prefix, so a made-up key never equals a real id.
const rowIds = new WeakMap<object, string>();
let nextRowId = 0;

const defaultGetRowId = <T extends object>(row: T) => {
  if ('id' in row && row.id != null) {
    return `id:${String(row.id)}`;
  }
  let id = rowIds.get(row);
  if (id == null) {
    id = `row:${nextRowId++}`;
    rowIds.set(row, id);
  }
  return id;
};

// The search values of a row: the value of each column that is searched.
function rowSearchValues<T extends object>(
  row: T,
  columns: SmartTableDefinition<T>[],
) {
  const values: string[] = [];
  for (const column of columns) {
    if (column.search === false) {
      continue;
    }
    const value =
      typeof column.search === 'function'
        ? column.search(row)
        : (row as Record<string, unknown>)[column.id];
    if (typeof value === 'string' || typeof value === 'number') {
      values.push(String(value));
    }
  }
  return values;
}

// The rows where one column holds the search text. The values of a row are
// searched as one text, on lines of their own, made ready for search once
// and kept as long as the values are the same, so typing stays fast with
// many rows. Lower case follows `locale`, not the machine, so the server
// and the browser find the same rows.
function useSearchedItems<T extends object>(
  items: T[],
  columns: SmartTableDefinition<T>[],
  search: string,
  locale: string | undefined,
) {
  const [cache] = useState(
    () =>
      new WeakMap<object, { value: string; locale: string; text: string }>(),
  );
  // One tag that Intl knows, not a list, as a list makes lower case much
  // slower. A tag Intl does not know, like `sma`, gives `en`, not the
  // language of the machine.
  const caseLocale = useMemo(
    () => new Intl.Collator(intlLocales(locale)).resolvedOptions().locale,
    [locale],
  );
  return useMemo(() => {
    const query = searchText(search, caseLocale);
    if (query === '') {
      return items;
    }
    // A text on more than one line could match across two columns in the
    // text of the row, so each value is searched on its own.
    const multiline = query.includes('\n');
    return items.filter((row) => {
      const values = rowSearchValues(row, columns);
      if (multiline) {
        return values.some((value) =>
          searchText(value, caseLocale).includes(query),
        );
      }
      const value = values.join('\n');
      let entry = cache.get(row);
      if (entry?.value !== value || entry.locale !== caseLocale) {
        entry = {
          value,
          locale: caseLocale,
          text: searchText(value, caseLocale),
        };
        cache.set(row, entry);
      }
      return entry.text.includes(query);
    });
  }, [items, columns, search, caseLocale, cache]);
}

const columnWidth = (column: SmartTableDefinition<any>) =>
  column.width != null ? `${column.width}%` : undefined;

export function SmartTable<T extends object>({
  items,
  columns: columnsProp,
  getRowId = defaultGetRowId,
  manual = false,
  total,
  page,
  onPageChange,
  limit,
  onLimitChange,
  limits,
  sortColumns,
  defaultSortColumns,
  onSortChange,
  search,
  renderFooter,
  isPending,
  ...tableProps
}: SmartTableProps<T>) {
  const columns = useColumns(columnsProp, items?.[0]);
  const tableSorting = useMemo(
    () =>
      createTableSorting<T>({
        keys: columns.reduce(
          (acc, column) => {
            if (typeof column.sort === 'function') {
              acc[column.id] = column.sort;
            }
            return acc;
          },
          // No prototype, so an id like `constructor` is not taken from it.
          Object.create(null) as Record<string, (value: T) => unknown>,
        ),
      }),
    [columns],
  );

  const {
    getThProps,
    sorted,
    sortColumns: activeSortColumns,
  } = useSorting(tableSorting, {
    sortColumns: sortColumns as SortKey<T>[] | undefined,
    initialSortingColumns: defaultSortColumns as SortKey<T>[] | undefined,
    onSortChange: onSortChange as
      | ((sortColumns: SortKey<T>[]) => void)
      | undefined,
  });
  // Sort only when the items or the sorting change, not on every page change.
  // Without sort columns the items keep their order, so there is nothing to
  // sort.
  const isSorting = !manual && activeSortColumns.length > 0;
  const sortedItems = useMemo(
    () => (isSorting ? sorted(items ?? []) : (items ?? [])),
    [isSorting, sorted, items],
  );
  // Search after sorting, so the sorted rows are kept while the user types.
  // Space before and after is not part of the search, so it is not a new
  // search either.
  const query = manual ? '' : (search ?? '').trim();
  const locale = useLocale();
  const shownItems = useSearchedItems(sortedItems, columns, query, locale);

  // Without a `total`, the count is not known while the items load
  // (`items={null}`, or `isPending` with the last rows still shown). Then
  // the page the user picked is kept.
  const itemCount = items == null ? null : shownItems.length;
  let knownTotal = itemCount;
  if (manual) {
    knownTotal = total ?? (isPending ? null : itemCount);
  }
  const pagination = usePaginationControls(knownTotal, {
    page,
    onPageChange,
    limit,
    onLimitChange,
    defaultLimit: limits?.[0],
    // With `manual` the app searches, and goes back to page 1 itself. The
    // table must not ask for page 1 when it turns on `manual`.
    resetPageOn: manual ? undefined : [query],
  });
  const pageItems = manual ? shownItems : pagination.paginate(shownItems);

  return (
    <Table
      {...tableProps}
      isPending={isPending}
      items={items == null ? null : pageItems}
      numColumns={columns.length}
      renderHeaderRow={() => (
        <tr>
          {columns.map((column) => {
            const thProps = {
              'data-align': column.align,
              style: { width: columnWidth(column) },
            };
            if (column.sort === false) {
              return (
                <th key={column.id} {...thProps}>
                  {column.header}
                </th>
              );
            }
            return (
              <th
                key={column.id}
                {...thProps}
                {...getThProps(column.id as any, column.header)}
              />
            );
          })}
        </tr>
      )}
      renderRow={(row) => (
        <tr key={getRowId(row)}>
          {columns.map((column) => (
            <td
              key={column.id}
              data-align={column.align}
              style={{ width: columnWidth(column) }}
            >
              {column.renderCell(row)}
            </td>
          ))}
        </tr>
      )}
      renderFooter={({ numColumns }) => (
        <>
          {renderFooter?.({ numColumns })}
          <tr>
            <td colSpan={numColumns}>
              <PaginationControls {...pagination.props} limits={limits} />
            </td>
          </tr>
        </>
      )}
    />
  );
}
