import React, {
  HTMLProps,
  ReactNode,
  useCallback,
  useMemo,
  useState
} from 'react';

import { cx } from '../utils';
import { VisuallyHidden } from '../VisuallyHidden';
import styles from './Table.module.css';

type Order = 'desc' | 'asc';

type Props<T> = {
  children?: ReactNode;
  loading?: boolean;
  renderHeaderRow: () => ReactNode;
  renderRow: (row: T, index: number) => ReactNode;
  items: T[] | null;
  caption?: ReactNode;
} & HTMLProps<HTMLTableElement>;

export function Table<T>({
  renderHeaderRow,
  renderRow,
  items,
  loading,
  caption,
  ...props
}: Props<T>) {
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

export function useTable<T>(initialOrderBy: keyof T) {
  const [limit, setLimit] = useState(10);
  const [page, setPage] = useState(1);
  const [orderBy, setOrderBy] = useState<keyof T>(initialOrderBy);
  const [order, setOrder] = useState<Order>('desc');
  const offset = (page - 1) * limit;

  const onLimitChange = useCallback((newLimit: number) => {
    setLimit(newLimit);
    setPage(1);
  }, []);

  const onSort = useCallback(
    (column: keyof T) => {
      if (orderBy === column) {
        setOrder(order => (order === 'asc' ? 'desc' : 'asc'));
      }

      setOrderBy(column);
      setPage(1);
    },
    [orderBy]
  );

  const onPageChange = useCallback((page: number) => {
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
      results: results.slice(offset, offset + limit)
    };
  }, [items, limit, offset, orderBy, order]);
}
