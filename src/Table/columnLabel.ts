// The name of a column as plain text, for `TableColumnMenu` and the labels
// of `SmartTable` cards.

interface Column {
  header: unknown;
  label?: string;
}

/**
 * The `label`, or the header when it is a text or a number. An element
 * could be hidden text, an icon or a control, which must not be shown
 * twice, so it gives `undefined`.
 */
export function columnLabel(column: Column): string | undefined {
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
  return undefined;
}
