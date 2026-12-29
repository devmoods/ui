import styles from './Table.module.scss';

import {
  type HTMLProps,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
  useMemo,
} from 'react';

import { columnLabel } from './columnLabel';
import {
  PaginationControls,
  usePaginationControls,
} from './PaginationControls';
import { createTableSorting, type SortKey, useSorting } from './sorting';
import { visibleColumns } from './visibleColumns';

import { Checkbox, type CheckboxProps } from '../Checkbox';
import { CheckboxGroupContext } from '../CheckboxGroup';
import { CircularProgress } from '../CircularProgress';
import { intlLocales } from '../languageTag';
import { Stack } from '../Layout';
import { useLocale } from '../LocaleProvider';
import { responsiveToggle } from '../responsiveCss';
import { searchText } from '../searchText';
import { type ResponsiveValue } from '../useResponsiveValue';
import { useSafeLayoutEffect } from '../useSafeLayoutEffect';
import { useText } from '../useText';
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
    let observedChild = el.firstElementChild;
    if (observedChild) {
      observer.observe(observedChild);
    }
    const mutationObserver = new MutationObserver(() => {
      const nextChild = el.firstElementChild;
      if (nextChild !== observedChild) {
        if (observedChild) {
          observer.unobserve(observedChild);
        }
        observedChild = nextChild;
        if (observedChild) {
          observer.observe(observedChild);
        }
      }
      update();
    });
    mutationObserver.observe(el, { childList: true });
    return () => {
      observer.disconnect();
      mutationObserver.disconnect();
    };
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
  /**
   * `cards` shows each row as a card: the first cell is the title, and the
   * other cells show their `data-label` before the value. The headers
   * become a row of sort buttons above the cards. Responsive, like
   * `['cards', 'table', 'table']` for cards on phones only. `SmartTable`
   * sets `data-label` from the column headers.
   */
  layout?: ResponsiveValue<'table' | 'cards'>;
}

// For each screen size, phone to desktop, whether the rows are cards.
function cardScreens(
  layout: TableProps<unknown>['layout'] = 'table',
): [boolean, boolean, boolean] {
  const [phone, tablet, desktop] = Array.isArray(layout)
    ? layout
    : [layout, layout, layout];
  return [phone === 'cards', tablet === 'cards', desktop === 'cards'];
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
  layout,
  className,
  style,
  ...props
}: TableProps<T>) {
  const tableRef = useRef<HTMLTableElement>(null);
  const forkedRef = useForkedRef(ref, tableRef);

  const headerCellCount = useHeaderCellCount(tableRef, numColumnsProp == null);
  const numColumns = numColumnsProp ?? headerCellCount;

  // The CSS picks the layout for the screen size, so the server HTML is
  // right on every screen. Tables without cards get none of the card CSS.
  const cards = cardScreens(layout);
  const someCards = cards.some(Boolean);
  const allCards = cards.every(Boolean);

  return (
    <table
      ref={forkedRef}
      {...props}
      className={cx(styles.root, someCards && styles.cards, className)}
      style={
        someCards && !allCards
          ? { ...responsiveToggle('table-cards', cards), ...style }
          : style
      }
    >
      {caption != null && typeof caption !== 'boolean' && caption !== '' && (
        <VisuallyHidden as="caption">{caption}</VisuallyHidden>
      )}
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
  /**
   * The name of the column in `TableColumnMenu`. By default the header,
   * when it is a text or a number, or else the `id`. Set it when the
   * header is an element, like an icon or a visually hidden text.
   */
  label?: string;
  /**
   * `false` keeps the column on screen: `hiddenColumns` does not hide it,
   * and `TableColumnMenu` leaves it out. Use it for the column that names
   * the row, and for a column without a header.
   */
  hideable?: boolean;
}

// The type of a row's `id` field, when it is a text or a number.
type RowIdField<T> = Extract<
  T extends { id?: infer I } ? I : never,
  string | number
>;

// `T`, but TypeScript does not take a type parameter from it. Like
// `NoInfer`, which TypeScript before 5.4 does not have.
type NotInferred<T> = [T][T extends unknown ? 0 : never];

export interface SmartTableProps<
  T extends object,
  Id extends string | number = string | number,
> extends Omit<TableProps<T>, 'renderHeaderRow' | 'renderRow' | 'numColumns'> {
  /**
   * The React key of a row, and its id in `selectedIds`. By default the
   * row's `id`. Rows without one, or with a `null` or `undefined` id, get a
   * key that follows the object, and can not be selected.
   */
  getRowId?: (row: T) => Id;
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
  /**
   * The ids of the columns to leave out, for example from a
   * `TableColumnMenu`. A hidden column is not searched, but the rows stay
   * sorted by it. Columns with `hideable: false`, and ids that are not a
   * column, are left alone.
   */
  hiddenColumns?: string[];
  /**
   * The ids of the selected rows, from `getRowId` or the row's `id`. Turns
   * on a column of checkboxes, with one in the header for all rows on the
   * page. Shift and click selects the rows between the last click and
   * this one. The table only adds and removes the ids of rows the user
   * clicks, so ids are kept when the user goes to another page, sorts or
   * searches, also with `manual`. Take ids out yourself when rows are
   * deleted.
   */
  selectedIds?: Id[];
  /** Gets the new selected ids when the user clicks a checkbox. */
  onSelectionChange?: (selectedIds: Id[]) => void;
}

// The id of a row in `selectedIds`, or `undefined` when it has none.
function selectionId<T extends object, Id extends string | number>(
  row: T,
  getRowId: ((row: T) => Id) | undefined,
): Id | undefined {
  const id = getRowId ? getRowId(row) : (row as { id?: unknown }).id;
  return typeof id === 'string' || typeof id === 'number'
    ? (id as Id)
    : undefined;
}

// Selects or unselects `ids`. Ids are compared as text, like in
// `selectedKeys`, so `'1'` and `1` are one row also when a wrapper mixes
// them. The order of the ids already selected is kept.
function changeSelection<Id extends string | number>(
  selected: Id[],
  ids: Id[],
  select: boolean,
): Id[] {
  const changed = new Set(ids.map(String));
  if (!select) {
    return selected.filter((id) => !changed.has(String(id)));
  }
  const had = new Set(selected.map(String));
  return [...selected, ...ids.filter((id) => !had.has(String(id)))];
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
      renderCell: (row) => String((row as Record<string, unknown>)[key]),
      sort: (row) => (row as Record<string, unknown>)[key],
    }));
  }, [columns, item]);
}

// The columns that show (see `visibleColumns`). The hidden ids come as
// one JSON text, so a new array with the same ids each render does not
// make a new list of columns, and search the rows again.
function useVisibleColumns<T extends object>(
  columns: SmartTableDefinition<T>[],
  hiddenKey: string,
): SmartTableDefinition<T>[] {
  return useMemo(
    () => visibleColumns(columns, JSON.parse(hiddenKey) as string[]),
    [columns, hiddenKey],
  );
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

const columnWidth = (column: { width?: number }) =>
  column.width != null ? `${column.width}%` : undefined;

// A checkbox of the table's own. A `CheckboxGroup` around the table is for
// checkboxes in the cells, so it must not take these.
function SelectionCheckbox(props: CheckboxProps) {
  return (
    <CheckboxGroupContext value={null}>
      <Checkbox {...props} className={styles.selectCheckbox} />
    </CheckboxGroupContext>
  );
}

// The ids in the selection have the type `getRowId` gives, or else the type
// of the row's `id` field. Without these, TypeScript could take the type
// from `selectedIds` alone, like texts from the URL, while the table adds
// the row's own ids, which are numbers.
export function SmartTable<T extends object, Id extends string | number>(
  props: SmartTableProps<T, Id> & { getRowId: (row: T) => Id },
): ReactNode;
export function SmartTable<
  T extends object,
  Id extends RowIdField<T> = RowIdField<T>,
>(
  props: Omit<
    SmartTableProps<T, Id>,
    'getRowId' | 'selectedIds' | 'onSelectionChange'
  > & {
    getRowId?: undefined;
    selectedIds?: NotInferred<Id>[];
    onSelectionChange?: (selectedIds: NotInferred<Id>[]) => void;
  },
): ReactNode;
// For props typed as `SmartTableProps<T>`, like in a component that wraps
// the table: `onSelectionChange` must take both texts and numbers.
export function SmartTable<T extends object>(
  props: SmartTableProps<T, string | number>,
): ReactNode;
export function SmartTable<T extends object>({
  items,
  columns: columnsProp,
  getRowId,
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
  hiddenColumns,
  selectedIds,
  onSelectionChange,
  renderFooter,
  isPending,
  layout,
  ...tableProps
  // The ids are texts and numbers.
  // oxlint-disable-next-line typescript/no-explicit-any -- so the signatures above fit it
}: SmartTableProps<T, any>) {
  type Id = string | number;
  const t = useText();
  const baseId = useId();
  const getKey = getRowId ?? defaultGetRowId;
  const allColumns = useColumns(columnsProp, items?.[0]);
  // The hidden ids as one text, compared by value.
  const hiddenIds = JSON.stringify(hiddenColumns ?? []);
  const columns = useVisibleColumns(allColumns, hiddenIds);
  // Hidden columns sort too, so a sort the user picked is kept when its
  // column is hidden.
  const tableSorting = useMemo(
    () =>
      createTableSorting<T>({
        keys: allColumns.reduce(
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
    [allColumns],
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
    // table must not ask for page 1 when it turns on `manual`. Hiding or
    // showing a column changes what a search finds, so it is a new search
    // too, but only while one is on. The hidden ids, not the columns that
    // show: columns made from the items come and go while they load, and
    // that is not a new search.
    resetPageOn: manual ? undefined : [query, query === '' ? '' : hiddenIds],
  });
  const pageItems = manual ? shownItems : pagination.paginate(shownItems);

  const selectable = selectedIds != null;
  // Labels for the cells in cards. Only then, so the HTML of other tables
  // stays the same.
  const hasCards = cardScreens(layout).some(Boolean);
  const selectedKeys = useMemo(
    () => new Set((selectedIds ?? []).map(String)),
    [selectedIds],
  );
  // The ids of the rows on the page that can be selected, in the order
  // shown.
  const pageIds: Id[] = [];
  if (selectable) {
    for (const row of pageItems) {
      const id = selectionId(row, getRowId);
      if (id != null) {
        pageIds.push(id);
      }
    }
  }
  const selectedOnPage = pageIds.filter((id) =>
    selectedKeys.has(String(id)),
  ).length;
  const allOnPageSelected =
    pageIds.length > 0 && selectedOnPage === pageIds.length;
  // The last row the user clicked, where a Shift click starts from.
  const anchorRef = useRef<string | null>(null);
  const shiftRef = useRef(false);

  const toggleRow = (id: Id, select: boolean, shift: boolean) => {
    const anchor = anchorRef.current;
    anchorRef.current = String(id);
    let ids = [id];
    if (shift && anchor != null) {
      const from = pageIds.findIndex((pageId) => String(pageId) === anchor);
      // A row on another page, or gone, is not a start.
      if (from !== -1) {
        const to = pageIds.findIndex((pageId) => String(pageId) === String(id));
        ids = pageIds.slice(Math.min(from, to), Math.max(from, to) + 1);
      }
    }
    onSelectionChange?.(changeSelection(selectedIds!, ids, select));
  };

  return (
    <Table
      {...tableProps}
      layout={layout}
      isPending={isPending}
      items={items == null ? null : pageItems}
      numColumns={columns.length + (selectable ? 1 : 0)}
      renderHeaderRow={() => (
        <tr>
          {selectable && (
            <th className={styles.selectCell}>
              <SelectionCheckbox
                aria-label={t('tableSelection.selectPage')}
                checked={allOnPageSelected}
                indeterminate={selectedOnPage > 0 && !allOnPageSelected}
                disabled={pageIds.length === 0}
                onChange={() => {
                  anchorRef.current = null;
                  onSelectionChange?.(
                    changeSelection(selectedIds!, pageIds, !allOnPageSelected),
                  );
                }}
              />
            </th>
          )}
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
                {...getThProps(
                  column.id as Exclude<keyof T, symbol>,
                  column.header,
                )}
              />
            );
          })}
        </tr>
      )}
      renderRow={(row, index) => {
        const id = selectable ? selectionId(row, getRowId) : undefined;
        const selected = id != null && selectedKeys.has(String(id));
        const checkboxId = `${baseId}-select-${index}`;
        const firstCellId = `${baseId}-cell-${index}`;
        return (
          <tr key={getKey(row)} data-selected={selected || undefined}>
            {selectable && (
              <td
                className={styles.selectCell}
                // Shift and click would also select the text between the
                // last click and this one.
                onMouseDown={(e) => {
                  if (e.shiftKey) {
                    e.preventDefault();
                  }
                }}
                // Firefox does not pass a click on the label with Shift
                // held on to the checkbox, so the table handles it here, the
                // same in every browser. A click on the checkbox itself,
                // like Shift and Space, goes to its own handlers, and a
                // click in the cell outside the label, in a tall row, does
                // nothing, like without Shift.
                onClick={(e) => {
                  const target = e.target as Element;
                  if (
                    !e.defaultPrevented &&
                    id != null &&
                    e.shiftKey &&
                    target.localName !== 'input' &&
                    target.closest('label') != null
                  ) {
                    e.preventDefault();
                    toggleRow(id, !selected, true);
                  }
                }}
              >
                {id != null && (
                  <SelectionCheckbox
                    id={checkboxId}
                    aria-label={t('tableSelection.selectRow')}
                    // "Select" and the text in the first column.
                    aria-labelledby={
                      columns.length > 0
                        ? `${checkboxId} ${firstCellId}`
                        : undefined
                    }
                    checked={selected}
                    onClick={(e) => {
                      shiftRef.current = e.shiftKey;
                    }}
                    onChange={(e) => {
                      const shift = shiftRef.current;
                      shiftRef.current = false;
                      toggleRow(id, e.currentTarget.checked, shift);
                    }}
                  />
                )}
              </td>
            )}
            {columns.map((column, columnIndex) => (
              <td
                key={column.id}
                id={selectable && columnIndex === 0 ? firstCellId : undefined}
                data-align={column.align}
                data-label={hasCards ? columnLabel(column) : undefined}
                style={{ width: columnWidth(column) }}
              >
                {column.renderCell(row)}
              </td>
            ))}
          </tr>
        );
      }}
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
