import styles from './Table.module.scss';

import {
  type HTMLProps,
  type ReactNode,
  useRef,
  useLayoutEffect,
  useState,
  useMemo,
} from 'react';

import {
  PaginationControls,
  usePaginationControls,
} from './PaginationControls';
import { createTableSorting, useSorting } from './sorting';

import { CircularProgress } from '../CircularProgress';
import { Stack } from '../Layout';
import { cx, useForkedRef } from '../utils';
import { VisuallyHidden } from '../VisuallyHidden';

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
  isPending?: boolean;
  renderHeaderRow: () => ReactNode;
  renderRow: (row: T, index: number) => ReactNode;
  renderEmpty?: ({ numColumns }: { numColumns: number }) => ReactNode;
  renderFooter?: ({ numColumns }: { numColumns: number }) => ReactNode;
  items: T[] | null;
  caption?: ReactNode;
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
  ...props
}: TableProps<T>) {
  const tableRef = useRef<HTMLTableElement>(null);
  const forkedRef = useForkedRef(ref, tableRef);

  const [numColumns, setNumColumns] = useState(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const headings = tableRef.current!.querySelectorAll('thead th');
    setNumColumns(headings.length);
  });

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
            {}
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
  sort: (obj: T) => unknown;
  width?: number;
}

interface SmartTableProps<T extends object> extends Omit<
  TableProps<T>,
  'renderHeaderRow' | 'renderRow'
> {
  getRowId?: (row: T) => number | string;
  columns?: SmartTableDefinition<T>[];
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

// Rows without an id get a key that follows the object, also when sorted.
const rowIds = new WeakMap<object, string>();
let nextRowId = 0;

const defaultGetRowId = <T extends object>(row: T) => {
  if ('id' in row) {
    return String(row.id);
  }
  let id = rowIds.get(row);
  if (id == null) {
    id = `row-${nextRowId++}`;
    rowIds.set(row, id);
  }
  return id;
};

export function SmartTable<T extends object>({
  items,
  columns: columnsProp,
  getRowId = defaultGetRowId,
}: SmartTableProps<T>) {
  const columns = useColumns(columnsProp, items?.[0]);
  const tableSorting = useMemo(
    () =>
      createTableSorting<T>({
        keys: columns.reduce(
          (acc, column) => {
            if (column.sort) {
              acc[column.id] = column.sort;
            }
            return acc;
          },
          {} as Record<string, (value: T) => unknown>,
        ),
      }),
    [columns],
  );

  const { getThProps, sorted } = useSorting(tableSorting);
  // Sort only when the items or the sorting change, not on every page change.
  const sortedItems = useMemo(() => sorted(items ?? []), [sorted, items]);

  const pagination = usePaginationControls(items?.length ?? 0);
  const paginatedItems = pagination.paginate(sortedItems);

  return (
    <Table
      items={paginatedItems}
      renderHeaderRow={() => (
        <tr>
          {columns.map((column) => (
            <th
              key={column.id}
              {...getThProps(column.id as any, column.header)}
            />
          ))}
        </tr>
      )}
      renderRow={(row) => (
        <tr key={getRowId(row)}>
          {columns.map((column) => (
            <td
              key={column.id}
              style={{
                width: column.width != null ? `${column.width}%` : undefined,
              }}
            >
              {column.renderCell(row)}
            </td>
          ))}
        </tr>
      )}
      renderFooter={({ numColumns }) => (
        <tr>
          <td colSpan={numColumns}>
            <PaginationControls {...pagination.props} />
          </td>
        </tr>
      )}
    />
  );
}
