import { type CellPosition, type CellRange } from './address';
import {
  shiftFormula,
  type SpreadsheetCell,
  type SpreadsheetData,
} from './formula';

export interface CellUpdate {
  row: number;
  col: number;
  value: SpreadsheetCell;
}

const isEmpty = (cell: SpreadsheetCell) => cell == null || cell === '';

/** The first cell an undo or redo would change despite its current lock. */
export function lockedChange(
  data: SpreadsheetData,
  next: SpreadsheetData,
  locked: (row: number, col: number) => boolean,
): CellPosition | undefined {
  for (let row = 0; row < Math.max(data.length, next.length); row++) {
    const before = data[row];
    const after = next[row];
    // Snapshots share unchanged rows. Only look inside the edited ones.
    if (before === after) {
      continue;
    }
    const width = Math.max(before?.length ?? 0, after?.length ?? 0);

    for (let col = 0; col < width; col++) {
      // Writing past a locked cell can add empty padding in its place.
      if (
        !Object.is(before?.[col] ?? '', after?.[col] ?? '') &&
        locked(row, col)
      ) {
        return { row, col };
      }
    }
  }
  return undefined;
}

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
        if (!Object.hasOwn(cells, col)) {
          cells[col] = '';
        }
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

const mod = (n: number, m: number) => ((n % m) + m) % m;

export interface TileOptions {
  /** The cell where the first copy starts. */
  alignAt: CellPosition;
  /** The cells to write. */
  target: CellRange;
  /** Where the cells were copied from. Formulas move with the copy then. */
  sourceAt: CellPosition | null;
  /** The width of a copy. Defaults to the first row. */
  width?: number;
  /**
   * The data to write over. A row that is shorter than `width` then only
   * clears the cells that have something in them.
   */
  data?: SpreadsheetData;
}

/**
 * Copies `cells`, which must have at least one cell, over `target`, again
 * and again like tiles, lined up with `alignAt`. With `sourceAt`, formulas
 * move with the copy, so `=A1` copied one down is `=A2`.
 *
 * The writes come one at a time. With `data`, a missing field over an
 * empty cell is skipped, so a ragged paste costs about as much as the
 * fields it has, not its widest row times its rows.
 */
export function* tileCells(
  cells: ReadonlyArray<ReadonlyArray<SpreadsheetCell>>,
  { alignAt, target, sourceAt, width = cells[0].length, data }: TileOptions,
): Generator<CellUpdate> {
  const height = cells.length;
  // Without copies side by side, the columns of a row run in order, so
  // the rest of a short row can be skipped at once.
  const oneWide = target.end.col - target.start.col < width;

  for (let row = target.start.row; row <= target.end.row; row++) {
    const i = mod(row - alignAt.row, height);
    const source = cells[i];
    const lastUsedCol = data ? (data[row]?.length ?? 0) - 1 : Infinity;

    for (let col = target.start.col; col <= target.end.col; col++) {
      const j = mod(col - alignAt.col, width);
      if (j >= source.length && data && !hasContent(data, row, col)) {
        if (oneWide && col >= lastUsedCol) {
          break;
        }
        continue;
      }
      // A short row has empty cells at the end.
      const value = source[j] ?? '';
      yield {
        row,
        col,
        value: sourceAt
          ? shiftFormula(value, row - sourceAt.row - i, col - sourceAt.col - j)
          : value,
      };
    }
  }
}
