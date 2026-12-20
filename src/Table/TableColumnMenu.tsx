import { type ReactNode } from 'react';

import { type SmartTableDefinition } from './Table';

import {
  DropdownMenu,
  type DropdownMenuItem,
  type DropdownMenuProps,
} from '../DropdownMenu';
import { useText } from '../useText';

export interface TableColumnMenuProps {
  /** The columns of the `SmartTable`. Columns with `hideable: false` are
   * left out of the menu. */
  columns: Pick<SmartTableDefinition<any>, 'id' | 'header' | 'hideable'>[];
  /** The ids of the hidden columns. Pass the same to `SmartTable`. */
  hiddenColumns: string[];
  /** Gets the new hidden ids when the user shows or hides a column. */
  onHiddenColumnsChange: (hiddenColumns: string[]) => void;
  /** The text on the button. "Columns" by default. */
  label?: ReactNode;
  /** Props for the button, like `variant` and `size`. */
  buttonProps?: DropdownMenuProps['buttonProps'];
}

/**
 * A menu where the user shows and hides the columns of a `SmartTable`. The
 * menu stays open while the user picks, and the last column on screen can
 * not be hidden.
 */
export function TableColumnMenu({
  columns,
  hiddenColumns,
  onHiddenColumnsChange,
  label,
  buttonProps,
}: TableColumnMenuProps) {
  const t = useText();
  const hidden = new Set(hiddenColumns);
  const isShown = (column: TableColumnMenuProps['columns'][number]) =>
    column.hideable === false || !hidden.has(column.id);
  const shownCount = columns.filter(isShown).length;

  const items: DropdownMenuItem[] = columns
    .filter((column) => column.hideable !== false)
    .map((column) => {
      const shown = isShown(column);
      const header = column.header;
      return {
        // A column without a header still needs a name in the menu.
        label:
          header == null || header === '' || typeof header === 'boolean'
            ? column.id
            : header,
        selected: shown,
        keepOpen: true,
        disabled: shown && shownCount <= 1,
        action: () =>
          onHiddenColumnsChange(
            shown
              ? [...hiddenColumns, column.id]
              : hiddenColumns.filter((id) => id !== column.id),
          ),
      };
    });

  return (
    <DropdownMenu
      items={items}
      label={label === undefined ? t('tableColumns.label') : label}
      buttonProps={buttonProps}
    />
  );
}
