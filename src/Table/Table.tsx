import * as React from 'react';

import { cx } from '../utils';
import { VisuallyHidden } from '../VisuallyHidden';
import styles from './Table.module.scss';

type Order = 'desc' | 'asc';

export function TableContainer(props: React.HTMLProps<HTMLDivElement>) {
  return (
    <div
      {...props}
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
  caption?: React.ReactNode;
}

export function Table<T>({
  renderHeaderRow,
  renderRow,
  items,
  loading,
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
  initialOrder?: Order;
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
  const [order, setOrder] = React.useState<Order>(initialOrder);
  const offset = (page - 1) * limit;

  const onLimitChange = React.useCallback((newLimit: number) => {
    setLimit(newLimit);
    setPage(1);
  }, []);

  const onSort = React.useCallback(
    (column: keyof T) => {
      if (orderBy === column) {
        setOrder(order => (order === 'asc' ? 'desc' : 'asc'));
      }

      setOrderBy(column);
      setPage(1);
    },
    [orderBy]
  );

  const onPageChange = React.useCallback((page: number) => {
    setPage(page);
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
    order: Order;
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
