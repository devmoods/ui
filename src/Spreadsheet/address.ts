/** A cell position. Both numbers count from 0, so A1 is `{ row: 0, col: 0 }`. */
export interface CellPosition {
  row: number;
  col: number;
}

/** A rectangle of cells. `start` is the top left, `end` the bottom right. */
export interface CellRange {
  start: CellPosition;
  end: CellPosition;
}

/** The letters of a column: 0 is A, 25 is Z and 26 is AA. */
export function columnName(col: number): string {
  let name = '';
  let n = col + 1;

  while (n > 0) {
    const rest = (n - 1) % 26;
    name = String.fromCharCode(65 + rest) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

/** The column index of letters like `AA`. Case does not matter. */
export function columnIndex(name: string): number {
  let index = 0;

  for (const char of name.toUpperCase()) {
    index = index * 26 + (char.charCodeAt(0) - 64);
  }
  return index - 1;
}

/** The address of a cell, like `B3`. */
export function cellAddress(row: number, col: number): string {
  return `${columnName(col)}${row + 1}`;
}

/** Reads an address like `B3` or `$B$3`. Returns `null` when it is not one. */
export function parseCellAddress(address: string): CellPosition | null {
  const match = /^\$?([A-Za-z]{1,3})\$?([1-9]\d{0,6})$/.exec(address.trim());
  if (!match) {
    return null;
  }
  return { row: Number(match[2]) - 1, col: columnIndex(match[1]) };
}

/** The range between two cells, in any order. */
export function normalizeRange(a: CellPosition, b: CellPosition): CellRange {
  return {
    start: { row: Math.min(a.row, b.row), col: Math.min(a.col, b.col) },
    end: { row: Math.max(a.row, b.row), col: Math.max(a.col, b.col) },
  };
}

/** The address of a range, like `A1:B3`, or `A1` for a single cell. */
export function rangeAddress({ start, end }: CellRange): string {
  const first = cellAddress(start.row, start.col);
  if (start.row === end.row && start.col === end.col) {
    return first;
  }
  return `${first}:${cellAddress(end.row, end.col)}`;
}
