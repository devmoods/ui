import styles from './Table.module.scss';

import { type HTMLProps, type ReactNode, useRef, useLayoutEffect } from 'react';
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
  columnWidthFixedAfterFirstRender?: boolean;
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
        {// eslint-disable-next-line react-hooks/refs
        renderFooter?.({ numColumns })}
      </tfoot>
    </table>
  );
}
