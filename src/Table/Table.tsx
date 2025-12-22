import styles from './Table.module.scss';

import {
  type HTMLProps,
  type ReactNode,
  useRef,
  useLayoutEffect,
  useState,
} from 'react';
import isEqual from 'react-fast-compare';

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

  useLayoutEffect(() => {
    if (!tableRef.current) {
      return;
    }
    const headings = tableRef.current.querySelectorAll('thead th');
    setNumColumns(headings.length);
  }, []);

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
