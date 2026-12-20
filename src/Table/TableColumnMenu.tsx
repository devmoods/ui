import { type ReactNode } from 'react';

import { type SmartTableDefinition } from './Table';
import { visibleColumns } from './visibleColumns';

import {
  DropdownMenu,
  type DropdownMenuItem,
  type DropdownMenuProps,
} from '../DropdownMenu';
import { useText } from '../useText';

type MenuColumn = Pick<
  SmartTableDefinition<any>,
  'id' | 'header' | 'label' | 'hideable'
>;

export interface TableColumnMenuProps {
  /** The columns of the `SmartTable`. Columns with `hideable: false` are
   * left out of the menu. */
  columns: MenuColumn[];
  /** The ids of the hidden columns. Pass the same to `SmartTable`. */
  hiddenColumns: string[];
  /** Gets the new hidden ids when the user shows or hides a column. */
  onHiddenColumnsChange: (hiddenColumns: string[]) => void;
  /** The text on the button. "Columns" by default. */
  label?: ReactNode;
  /** Props for the button, like `variant` and `size`. */
  buttonProps?: DropdownMenuProps['buttonProps'];
}

// The name of a column in the menu, as plain text. The header is shown
// again only when it is a text or a number: an element could be hidden
// text, an icon or a control, which must not be in the menu twice.
function columnLabel(column: MenuColumn) {
  const { label, header } = column;
  if (label != null && label.trim() !== '') {
    return label;
  }
  if (
    (typeof header === 'string' && header.trim() !== '') ||
    typeof header === 'number'
  ) {
    return String(header);
  }
  return column.id;
}

/**
 * A menu where the user shows and hides the columns of a `SmartTable`. The
 * menu stays open while the user picks, and the last column on screen can
 * not be hidden. With no column to hide, the button is disabled.
 */
export function TableColumnMenu({
  columns,
  hiddenColumns,
  onHiddenColumnsChange,
  label,
  buttonProps,
}: TableColumnMenuProps) {
  const t = useText();
  // The same columns as the table shows, also when it shows one the
  // hidden ids leave out, so it is never empty.
  const shown = visibleColumns(columns, hiddenColumns);
  const shownIds = new Set(shown.map((column) => column.id));
  // The hidden ids, without the columns that show anyway. Ids that are not
  // a column are kept.
  const hidden = hiddenColumns.filter((id) => !shownIds.has(id));

  const items: DropdownMenuItem[] = columns
    .filter((column) => column.hideable !== false)
    .map((column) => {
      const isShown = shownIds.has(column.id);
      return {
        label: columnLabel(column),
        selected: isShown,
        keepOpen: true,
        disabled: isShown && shown.length <= 1,
        action: () =>
          onHiddenColumnsChange(
            isShown
              ? [...hidden, column.id]
              : hidden.filter((id) => id !== column.id),
          ),
      };
    });

  return (
    <DropdownMenu
      // A new menu when the choices run out or come back, so a menu that
      // was open closes, and does not stay open and empty.
      key={items.length === 0 ? 'empty' : 'choices'}
      items={items}
      label={label === undefined ? t('tableColumns.label') : label}
      buttonProps={{
        ...buttonProps,
        disabled: items.length === 0 || buttonProps?.disabled,
      }}
    />
  );
}
