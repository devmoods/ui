import { type CellRange } from './address';
import { type SpreadsheetCell, type SpreadsheetData } from './formula';

export interface CellUpdate {
  row: number;
  col: number;
  value: SpreadsheetCell;
}

const isEmpty = (cell: SpreadsheetCell) => cell == null || cell === '';

/**
 * Writes cells and returns new data. Only the rows that change are copied,
 * so a write to a sheet with 100 000 rows stays cheap. Returns the same data
 * when nothing changes.
 */
export function writeCells(
  data: SpreadsheetData,
  updates: Iterable<CellUpdate>,
): SpreadsheetData {
  let rows: Array<ReadonlyArray<SpreadsheetCell> | undefined> | null = null;
  const copied = new Set<number>();

  for (const { row, col, value } of updates) {
    const current = (rows ?? data)[row]?.[col];
    if (current === value || (isEmpty(current) && isEmpty(value))) {
      continue;
    }
    rows ??= data.slice();
    if (!copied.has(row)) {
      copied.add(row);
      rows[row] = rows[row]?.slice() ?? [];
    }
    (rows[row] as SpreadsheetCell[])[col] = value;
  }

  if (!rows) {
    return data;
  }
  // Writing past the end leaves holes. Fill them, so the data is easy to
  // read and send as JSON.
  for (let row = 0; row < rows.length; row++) {
    const cells = (rows[row] ??= []) as SpreadsheetCell[];
    if (copied.has(row)) {
      for (let col = 0; col < cells.length; col++) {
        cells[col] ??= '';
      }
    }
  }
  return rows;
}

/** The raw cells in a range, row by row. */
export function readRange(
  data: SpreadsheetData,
  { start, end }: CellRange,
): SpreadsheetCell[][] {
  const result: SpreadsheetCell[][] = [];
  for (let row = start.row; row <= end.row; row++) {
    const cells: SpreadsheetCell[] = [];
    for (let col = start.col; col <= end.col; col++) {
      cells.push(data[row]?.[col]);
    }
    result.push(cells);
  }
  return result;
}

/** The size of the data: the number of rows, and of cells in the widest row. */
export function dataSize(data: SpreadsheetData) {
  let cols = 0;
  for (const cells of data) {
    if (cells && cells.length > cols) {
      cols = cells.length;
    }
  }
  return { rows: data.length, cols };
}

/** True when the cell has something in it. */
export function hasContent(data: SpreadsheetData, row: number, col: number) {
  return !isEmpty(data[row]?.[col]);
}
