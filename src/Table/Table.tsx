import styles from './Table.module.scss';

import {
  useState,
  type HTMLProps,
  useCallback,
  type ReactNode,
  useRef,
  useLayoutEffect,
} from 'react';
import isEqual from 'react-fast-compare';

import { type TableOrder } from './sorting';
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
  items: T[] | null;
  footer?: ReactNode;
  caption?: ReactNode;
  columnWidthFixedAfterFirstRender?: boolean;
}

export function Table<T>({
  ref,
  isPending,
  renderHeaderRow,
  renderRow,
  renderEmpty,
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

    const hasChanged = !isEqual(widths, initialHeadings.current);

    if (initialHeadings.current && hasChanged) {
      for (let i = 0; i < headings.length; i++) {
        headings[i].style.width = initialHeadings.current[i];
      }
    }
  });

  // eslint-disable-next-line react-hooks/refs
  const numColumns = initialHeadings.current?.length ?? 0;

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
      <tfoot>
        {isPending && (
          <tr>
            {/* eslint-disable-next-line react-hooks/refs */}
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
          // eslint-disable-next-line react-hooks/refs
          renderEmpty?.({ numColumns })}
        {footer}
      </tfoot>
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
