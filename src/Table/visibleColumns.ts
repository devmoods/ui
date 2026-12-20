// Which columns show, for both `SmartTable` and `TableColumnMenu`, so the
// menu always shows what the table does.

interface Column {
  id: string;
  hideable?: boolean;
}

/**
 * The columns that are not in `hidden`. Columns with `hideable: false` are
 * always shown. When every column would be hidden, like after the only
 * column left out of a saved choice is removed from the app, the first
 * one shows, so the table never has rows without cells.
 */
export function visibleColumns<C extends Column>(
  columns: C[],
  hidden: readonly string[] | undefined,
): C[] {
  if (hidden == null || hidden.length === 0) {
    return columns;
  }
  const ids = new Set(hidden);
  const shown = columns.filter(
    (column) => column.hideable === false || !ids.has(column.id),
  );
  return shown.length === 0 && columns.length > 0 ? [columns[0]!] : shown;
}
