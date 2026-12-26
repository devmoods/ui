import styles from './Spreadsheet.module.scss';

import {
  type ClipboardEvent,
  type CSSProperties,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  memo,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  type UIEvent,
  useId,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';

import {
  type CellPosition,
  type CellRange,
  normalizeRange,
  parseCellAddress,
  rangeAddress,
  cellAddress,
  columnName,
} from './address';
import { clipIdFromHtml, parseTsv, toHtmlTable, toTsv } from './clipboard';
import {
  type CellUpdate,
  dataSize,
  hasContent,
  lockedChange,
  readRange,
  tileCells,
  writeCells,
} from './data';
import {
  cellText,
  commitSpreadsheetEngine,
  createSpreadsheetEngine,
  updateSpreadsheetEngine,
  FormulaError,
  formatSpreadsheetValue,
  type SpreadsheetCell,
  type SpreadsheetData,
  type SpreadsheetEngine,
  typedCell,
} from './formula';

import { isComposingKey } from '../isComposingKey';
import { intlLocales } from '../languageTag';
import { LocaleTexts } from '../LocaleTexts';
import { type NumberStyle, numberStyleFor } from '../numberStyle';
import { useLocaleProp } from '../useLocaleProp';
import { useSafeLayoutEffect } from '../useSafeLayoutEffect';
import { useText } from '../useText';
import { cx, useForkedRef } from '../utils';
import { VisuallyHidden } from '../VisuallyHidden';

/** Settings for one column of a `Spreadsheet`. */
export interface SpreadsheetColumn {
  /** A name shown in the header after the letter, like `B Price`. */
  title?: string;
  /** The width in pixels to start with. The user can drag to resize. */
  width?: number;
  /**
   * How numbers in the column show, in the language of the sheet. Like
   * `{ style: 'currency', currency: 'NOK' }`, or `{ style: 'percent' }`
   * for 0.25 as 25 %. The data and the formulas keep the plain number.
   */
  format?: Intl.NumberFormatOptions;
}

export interface SpreadsheetProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'onChange' | 'defaultValue'
> {
  ref?: Ref<HTMLDivElement>;
  /** The cells, row by row, when you hold the state yourself. */
  value?: SpreadsheetData;
  /** The cells to start with, when the spreadsheet holds the state. */
  defaultValue?: SpreadsheetData;
  /** Called with new data after each change, like an edit or a paste. */
  onChange?: (value: SpreadsheetData) => void;
  /** The number of rows. Defaults to the data and 20 more, at least 100. */
  rowCount?: number;
  /**
   * The number of columns. Defaults to the data, at least 26 (A to Z). At
   * most 16 384, like Excel.
   */
  columnCount?: number;
  /** The height of each row in pixels, at least 16. */
  rowHeight?: number;
  /** The width in pixels of columns without their own width, at least 24. */
  columnWidth?: number;
  /** Settings for the columns, from A. Columns left out get the defaults. */
  columns?: SpreadsheetColumn[];
  /**
   * Called when the user changes the width of a column, or resets it. Save
   * the width and pass it back in `columns` to keep it.
   */
  onColumnResize?: (column: number, width: number) => void;
  /**
   * Cells can be selected and copied, but not changed. A function locks only
   * the cells it returns `true` for, like labels and totals:
   * `(row, col) => col === 0`.
   */
  readOnly?: boolean | ((row: number, col: number) => boolean);
  /** Shows the bar with the cell address and its content. */
  formulaBar?: boolean;
  /** Shows the sum, average and count of the selected numbers. */
  statusBar?: boolean;
  /**
   * The language of numbers in cells, like `nb`. Defaults to the one from
   * `LocaleProvider`. In Norwegian, `1,5` and `1 234,5` are numbers, and
   * numbers show with a comma. Formulas always use `.`.
   */
  locale?: string;
  /** The name of the grid for screen readers. */
  label?: string;
}

interface Selection {
  /** The active cell. Shift and arrows or drag move `focus`. */
  anchor: CellPosition;
  focus: CellPosition;
  /**
   * Set when the user picked whole rows or columns with a header, or all
   * with the corner or Ctrl+A. A copy of those stops at the end of the data.
   */
  whole?: 'rows' | 'cols' | 'all';
}

interface Editing {
  row: number;
  col: number;
  draft: string;
  /**
   * `enter`: started by typing, so arrows end the edit and move, like in
   * Excel. `edit`: started with Enter, F2 or a double click, so arrows move
   * in the text.
   */
  mode: 'enter' | 'edit';
  /** Where the user types: in the cell, or in the formula bar. */
  origin: 'cell' | 'bar';
}

interface Snapshot {
  data: SpreadsheetData;
  selection: Selection;
}

interface Clip {
  /** Also on the clipboard, to know a paste is this copy. */
  id: string;
  text: string;
  cells: SpreadsheetCell[][];
  origin: CellPosition;
  cut: boolean;
}

type DragMode = 'cells' | 'rows' | 'cols' | 'fill';

// The last copy in any sheet on the page, so a paste in another sheet
// keeps the formulas too.
let lastClip: Clip | null = null;
let clipCount = 0;
// Other tabs and pages count from 1 too, so each page adds its own random
// part.
const clipSession =
  Math.random().toString(36).slice(2) + Date.now().toString(36);
// A type of our own on the clipboard, next to the text.
const CLIP_TYPE = 'application/x-devmoods-spreadsheet';

const HISTORY_LIMIT = 100;
const ROW_OVERSCAN = 6;
const COL_OVERSCAN = 2;
const MIN_COLUMN_WIDTH = 24;
const MIN_ROW_HEIGHT = 16;
// How much Alt, Shift and an arrow changes the width of a column.
const COLUMN_WIDTH_STEP = 10;
// The status bar sums this many cells at once. Bigger selections are
// summed in chunks of the other size, between frames.
const STATS_AT_ONCE_CELLS = 20_000;
const STATS_CHUNK_CELLS = 5000;

interface Stats {
  sum: number;
  numbers: number;
  count: number;
}

/** Adds the cells of one row, from `left` to `right`, to `stats`. */
function addRowStats(
  stats: Stats,
  engine: SpreadsheetEngine,
  data: SpreadsheetData,
  row: number,
  left: number,
  right: number,
) {
  const lastCol = Math.min(right, (data[row]?.length ?? 0) - 1);

  for (let col = left; col <= lastCol; col++) {
    const value = engine.getValue(row, col);
    if (value != null && value !== '') {
      stats.count++;
    }
    if (typeof value === 'number') {
      stats.sum += value;
      stats.numbers++;
    }
  }
}

// Like Excel. The formula engine has room for this many.
const MAX_COLUMNS = 16_384;
// What the server renders, and the first render before the size is known.
const INITIAL_VIEWPORT = { top: 0, left: 0, width: 1200, height: 600 };

const lineCount = (text: string) => text.split('\n').length;

const samePosition = (a: CellPosition, b: CellPosition) =>
  a.row === b.row && a.col === b.col;

const inRange = (range: CellRange, row: number, col: number) =>
  row >= range.start.row &&
  row <= range.end.row &&
  col >= range.start.col &&
  col <= range.end.col;

function* skipLocked(
  updates: Iterable<CellUpdate>,
  locked: (row: number, col: number) => boolean,
) {
  for (const update of updates) {
    if (!locked(update.row, update.col)) {
      yield update;
    }
  }
}

/** The first index with `offsets[index] > x`, minus one. */
function findColumn(offsets: number[], x: number) {
  let low = 0;
  let high = offsets.length - 2;

  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (offsets[middle] <= x) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

interface RowProps {
  row: number;
  engine: SpreadsheetEngine;
  firstCol: number;
  lastCol: number;
  offsets: number[];
  rowHeight: number;
  /** The selected columns in this row, or -1. */
  selectedFrom: number;
  selectedTo: number;
  /** The active cell in this row, or -1. */
  activeCol: number;
  activeId: string;
  /** The name of the active cell for screen readers, with its address. */
  activeLabel?: string;
  /** One flag per visible cell, starting at firstCol. */
  locked?: string;
  /** The number format of each column, by index. */
  formats: NumberFormats;
}

type NumberFormats = (Intl.NumberFormat | undefined)[];

/** The text of a cell, with the number format of its column. */
function displayText(
  engine: SpreadsheetEngine,
  formats: NumberFormats,
  row: number,
  col: number,
) {
  const format = formats[col];
  const value = format && engine.getValue(row, col);
  return typeof value === 'number'
    ? format!.format(value)
    : engine.getText(row, col);
}

const typeOf = (value: unknown) =>
  typeof value === 'number'
    ? 'number'
    : typeof value === 'boolean'
      ? 'boolean'
      : value instanceof FormulaError
        ? 'error'
        : undefined;

// Rows only render again when their own props change. Selection is given as
// numbers, so moving the selection only renders the rows it touches.
const SpreadsheetRow = memo(function SpreadsheetRow({
  row,
  engine,
  firstCol,
  lastCol,
  offsets,
  rowHeight,
  selectedFrom,
  selectedTo,
  activeCol,
  activeId,
  activeLabel,
  locked,
  formats,
}: RowProps) {
  const cells: ReactNode[] = [];

  for (let col = firstCol; col <= lastCol; col++) {
    const value = engine.getValue(row, col);
    const selected = col >= selectedFrom && col <= selectedTo;
    const readOnly = locked?.[col - firstCol] === '1' || undefined;
    cells.push(
      <div
        key={col}
        role="gridcell"
        id={col === activeCol ? activeId : undefined}
        aria-colindex={col + 2}
        aria-selected={selected}
        aria-label={col === activeCol ? activeLabel : undefined}
        // ARIA 1.2 allows it on a gridcell. The lint rule's list is older.
        // oxlint-disable-next-line jsx-a11y/role-supports-aria-props
        aria-readonly={readOnly}
        data-col={col}
        data-readonly={readOnly}
        data-type={typeOf(value)}
        className={styles.cell}
        style={{ width: offsets[col + 1] - offsets[col] }}
      >
        {displayText(engine, formats, row, col)}
      </div>,
    );
  }
  return (
    <div
      role="row"
      aria-rowindex={row + 2}
      data-row={row}
      className={styles.row}
      style={{ top: row * rowHeight, height: rowHeight }}
    >
      <div
        role="rowheader"
        aria-colindex={1}
        data-col={-1}
        data-selected={selectedFrom >= 0 || undefined}
        className={styles.rowHeader}
      >
        {row + 1}
      </div>
      <div
        role="presentation"
        className={styles.spacer}
        style={{ width: offsets[firstCol] }}
      />
      {cells}
    </div>
  );
});

function SpreadsheetContent({
  ref,
  value,
  defaultValue,
  onChange,
  rowCount: rowCountProp,
  columnCount: columnCountProp,
  rowHeight: rowHeightProp = 32,
  columnWidth = 100,
  columns,
  onColumnResize,
  readOnly = false,
  formulaBar = true,
  statusBar = true,
  label,
  locale: localeProp,
  className,
  ...props
}: SpreadsheetProps) {
  const t = useText();
  const id = useId();
  // A row height of 0 would put every row on screen.
  const rowHeight = Math.max(MIN_ROW_HEIGHT, rowHeightProp);
  const activeId = `${id}-active`;
  // `readOnly` as a function locks single cells. The sheet stays open for
  // the rest: paste, fill and delete skip the locked cells.
  const sheetReadOnly = readOnly === true;
  const lockedCell = typeof readOnly === 'function' ? readOnly : undefined;
  const isLocked = (row: number, col: number) =>
    sheetReadOnly || (lockedCell?.(row, col) ?? false);

  const sheetRef = useRef<HTMLDivElement>(null);
  const mergedRef = useForkedRef(ref, sheetRef);
  const gridRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const formulaInputRef = useRef<HTMLTextAreaElement>(null);
  const copyTargetRef = useRef<HTMLSpanElement>(null);

  const isControlled = value !== undefined;
  const [innerData, setInnerData] = useState<SpreadsheetData>(
    () => defaultValue ?? [],
  );
  const data = isControlled ? value : innerData;
  // A new engine keeps the values the change can not touch, so an edit
  // does not compute a long chain of formulas again.
  const locale = useLocaleProp(localeProp);
  const numberStyle = numberStyleFor(locale);
  // A new language reads numbers in another way, so it starts anew.
  const engineRef = useRef<{
    engine: SpreadsheetEngine;
    style: NumberStyle;
  } | null>(null);
  const engine = useMemo(
    () =>
      engineRef.current?.style === numberStyle
        ? updateSpreadsheetEngine(engineRef.current.engine, data)
        : createSpreadsheetEngine(data, { locale }),
    [data, locale, numberStyle],
  );
  useSafeLayoutEffect(() => {
    engineRef.current = { engine, style: numberStyle };
    commitSpreadsheetEngine(engine);
  }, [engine, numberStyle]);
  const size = useMemo(() => dataSize(data), [data]);
  // As a string, so a new `columns` array with the same formats keeps the
  // formats, and the rows do not render again.
  const formatKey = JSON.stringify(
    columns?.map((column) => column?.format ?? null) ?? [],
  );
  const formats = useMemo<NumberFormats>(
    () =>
      (JSON.parse(formatKey) as (Intl.NumberFormatOptions | null)[]).map(
        // English without a language, like the rest of the sheet. The
        // default of the runtime can differ between server and browser.
        (format) =>
          format
            ? new Intl.NumberFormat(intlLocales(locale), format)
            : undefined,
      ),
    [formatKey, locale],
  );

  const rowCount = Math.max(1, rowCountProp ?? Math.max(100, size.rows + 20));
  const colCount = Math.min(
    MAX_COLUMNS,
    Math.max(1, columnCountProp ?? Math.max(26, size.cols)),
  );
  const headerHeight = rowHeight;
  const rowHeaderWidth = Math.max(40, String(rowCount).length * 8 + 24);

  const [resized, setResized] = useState<Record<number, number>>({});
  // The width a column starts with, and gets back on a reset.
  const startWidth = (col: number) =>
    Math.max(MIN_COLUMN_WIDTH, columns?.[col]?.width ?? columnWidth);
  // Only the widths supplied by the caller go in the key. Rebuilding the
  // offsets walks every column, including thousands of implicit ones.
  const widthsKey = useMemo(
    () => JSON.stringify(columns?.map((column) => column?.width) ?? []),
    [columns],
  );
  const offsets = useMemo(() => {
    const widths = JSON.parse(widthsKey) as (number | null)[];
    const result = [0];

    for (let col = 0; col < colCount; col++) {
      const width =
        resized[col] ?? Math.max(MIN_COLUMN_WIDTH, widths[col] ?? columnWidth);
      result.push(result[col] + width);
    }
    return result;
  }, [colCount, resized, widthsKey, columnWidth]);
  const totalWidth = rowHeaderWidth + offsets[colCount];
  const totalHeight = headerHeight + rowCount * rowHeight;

  const [selection, setSelection] = useState<Selection>({
    anchor: { row: 0, col: 0 },
    focus: { row: 0, col: 0 },
  });
  const clampPosition = (position: CellPosition): CellPosition => ({
    row: Math.min(Math.max(position.row, 0), rowCount - 1),
    col: Math.min(Math.max(position.col, 0), colCount - 1),
  });
  // The sheet can shrink under the selection, when the data changes.
  const active = clampPosition(selection.anchor);
  const range = normalizeRange(active, clampPosition(selection.focus));
  const isSingleCell = samePosition(range.start, range.end);

  const [editing, setEditingState] = useState<Editing | null>(null);
  // Blur comes before React renders, so handlers read the edit from here.
  const editingRef = useRef<Editing | null>(null);
  const setEditing = (next: Editing | null) => {
    editingRef.current = next;
    setEditingState(next);
  };

  const [fillTarget, setFillTarget] = useState<CellRange | null>(null);
  // While the user drags a selection, the fill handle is hidden. It sits at
  // the corner the pointer moves to, and would hide the cells under it.
  const [selecting, setSelecting] = useState(false);
  const fillTargetRef = useRef<CellRange | null>(null);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  // A note for screen readers, like the new width of a column after a
  // resize with the keys. `at` is the selection it was made on: it is old
  // when that changes.
  const [note, setNote] = useState<{
    at: string;
    text: string;
    locked?: CellPosition;
  } | null>(null);

  const history = useRef<{ undo: Snapshot[]; redo: Snapshot[] }>({
    undo: [],
    redo: [],
  });
  const lastPointerType = useRef<string>('mouse');

  // --- Viewport --------------------------------------------------------------

  const [viewport, setViewport] = useState(INITIAL_VIEWPORT);

  const computeWindow = (view: typeof INITIAL_VIEWPORT) => {
    const bodyHeight = Math.max(0, view.height - headerHeight);
    const bodyWidth = Math.max(0, view.width - rowHeaderWidth);
    const firstRow = Math.floor(view.top / rowHeight);
    const lastRow = Math.ceil((view.top + bodyHeight) / rowHeight);
    const firstCol = findColumn(offsets, view.left);
    const lastCol = findColumn(offsets, view.left + bodyWidth);
    return {
      firstRow: Math.max(0, firstRow - ROW_OVERSCAN),
      lastRow: Math.min(rowCount - 1, lastRow + ROW_OVERSCAN),
      firstCol: Math.max(0, firstCol - COL_OVERSCAN),
      lastCol: Math.min(colCount - 1, lastCol + COL_OVERSCAN),
    };
  };
  const visible = computeWindow(viewport);
  // An inline predicate can capture new state. Compare its visible results
  // by row so equivalent closures do not redraw the whole viewport.
  const { firstRow, lastRow: endRow, firstCol, lastCol: endCol } = visible;
  const locks = useMemo(() => {
    if (!lockedCell) {
      return;
    }
    const rows: string[] = [];

    for (let row = firstRow; row <= endRow; row++) {
      let flags = '';

      for (let col = firstCol; col <= endCol; col++) {
        flags += lockedCell(row, col) ? '1' : '0';
      }
      rows.push(flags);
    }
    return rows;
  }, [lockedCell, firstRow, endRow, firstCol, endCol]);

  // The part of the grid the user can see. Never more than the window can
  // show: without the CSS, like while it loads, the grid is as tall as all
  // its rows, and would render them all. A grid taller than the window
  // shows the part the page is scrolled to.
  const readViewport = (el: HTMLElement) => {
    const width = el.clientWidth || INITIAL_VIEWPORT.width;
    const height = el.clientHeight || INITIAL_VIEWPORT.height;
    const rect = el.getBoundingClientRect();
    // No layout, like in tests, has a rectangle of 0.
    const hiddenAbove =
      rect.height > 0 ? Math.min(Math.max(0, -rect.top), height) : 0;
    const hiddenLeft =
      rect.width > 0 ? Math.min(Math.max(0, -rect.left), width) : 0;
    return {
      top: el.scrollTop + hiddenAbove,
      left: el.scrollLeft + hiddenLeft,
      width: Math.min(
        width - hiddenLeft,
        window.innerWidth || INITIAL_VIEWPORT.width,
      ),
      height: Math.min(
        height - hiddenAbove,
        window.innerHeight || INITIAL_VIEWPORT.height,
      ),
    };
  };

  // Only render again when other rows or columns come into view.
  const updateViewport = (el: HTMLElement) => {
    const next = readViewport(el);
    const nextWindow = computeWindow(next);
    if (
      nextWindow.firstRow !== visible.firstRow ||
      nextWindow.lastRow !== visible.lastRow ||
      nextWindow.firstCol !== visible.firstCol ||
      nextWindow.lastCol !== visible.lastCol
    ) {
      setViewport(next);
    }
  };
  const updateViewportRef = useRef(updateViewport);
  useSafeLayoutEffect(() => {
    updateViewportRef.current = updateViewport;
  });

  useSafeLayoutEffect(() => {
    const el = gridRef.current!;
    updateViewportRef.current(el);
    // Safari only lets Cut and Copy run on text that can not be edited when
    // these events are cancelled.
    const enableClipboard = (event: Event) => {
      if (event.target === el || event.target === copyTargetRef.current) {
        event.preventDefault();
      }
    };
    el.addEventListener('beforecut', enableClipboard);
    el.addEventListener('beforecopy', enableClipboard);
    const observer = new ResizeObserver(() => updateViewportRef.current(el));
    observer.observe(el);
    // Scrolling the page, or a box around the grid, shows another part of
    // a grid that is taller than the window.
    const onOtherScroll = (event: Event) => {
      if (event.target !== el) {
        updateViewportRef.current(el);
      }
    };
    const options = { capture: true, passive: true };
    window.addEventListener('scroll', onOtherScroll, options);
    window.addEventListener('resize', onOtherScroll);
    return () => {
      observer.disconnect();
      el.removeEventListener('beforecut', enableClipboard);
      el.removeEventListener('beforecopy', enableClipboard);
      window.removeEventListener('scroll', onOtherScroll, options);
      window.removeEventListener('resize', onOtherScroll);
    };
  }, []);

  const onScroll = (event: UIEvent<HTMLDivElement>) =>
    updateViewport(event.currentTarget);

  const pageRows = () =>
    Math.max(1, Math.floor((viewport.height - headerHeight) / rowHeight));

  // Scrolls just enough to show a cell below the sticky headers. A cell
  // past the edge, like ZZ1 typed in the name box, is moved to the edge.
  const scrollToCell = (position: CellPosition) => {
    const { row, col } = clampPosition(position);
    const el = gridRef.current!;
    const top = row * rowHeight;
    const bodyHeight = el.clientHeight - headerHeight;
    if (top < el.scrollTop) {
      el.scrollTop = top;
    } else if (top + rowHeight > el.scrollTop + bodyHeight) {
      el.scrollTop = top + rowHeight - bodyHeight;
    }
    const left = offsets[col];
    const right = offsets[col + 1];
    const bodyWidth = el.clientWidth - rowHeaderWidth;
    if (left < el.scrollLeft) {
      el.scrollLeft = left;
    } else if (right > el.scrollLeft + bodyWidth) {
      el.scrollLeft = Math.min(left, right - bodyWidth);
    }
  };

  // --- Changes ---------------------------------------------------------------

  // The data the history belongs to. When the parent gives other data, like
  // another file, the old history would undo into the wrong sheet.
  // An open edit would write into the new sheet, so it is closed too.
  const knownData = useRef(data);
  // A change in a controlled sheet that the parent has not passed back as
  // `value` yet. The parent can say no to it by not passing it back, so it
  // goes into the history only when it comes back.
  const pending = useRef<{ data: SpreadsheetData; accept: () => void } | null>(
    null,
  );
  useSafeLayoutEffect(() => {
    if (data !== knownData.current) {
      const waiting = pending.current;
      pending.current = null;
      if (waiting?.data === data) {
        knownData.current = data;
        waiting.accept();
        return;
      }
      // An edit goes on when its cell is the same in the new data, so a
      // parent that makes a new array with the same cells loses no typing.
      const current = editingRef.current;
      const cell = (sheet: SpreadsheetData) =>
        cellText(sheet[current!.row]?.[current!.col], numberStyle);
      if (current && cell(knownData.current) !== cell(data)) {
        setEditing(null);
      }
      knownData.current = data;
      history.current = { undo: [], redo: [] };
    }
  }, [data]);

  // A cell that turns read only can not be edited any more.
  useSafeLayoutEffect(() => {
    const current = editingRef.current;
    if (current && isLocked(current.row, current.col)) {
      setEditing(null);
    }
  }, [readOnly]);

  // A fill is stopped when the data or the size changes, or the whole sheet
  // turns read only, since it would write from old state. A new `readOnly`
  // function does not stop it: it is often an inline prop that is new on
  // every render. The fill uses the locks from when it ends. A drag that only
  // selects goes on, also when the click that started it saved an edit. All
  // drags stop when the sheet unmounts.
  const drag = useRef<{ mode: DragMode; stop: () => void } | null>(null);
  useSafeLayoutEffect(() => {
    if (drag.current?.mode === 'fill') {
      drag.current.stop();
    }
  }, [data, sheetReadOnly, rowCount, colCount]);
  useSafeLayoutEffect(() => () => drag.current?.stop(), []);

  // An edit of a cell that is no longer in the sheet is closed.
  useSafeLayoutEffect(() => {
    const current = editingRef.current;
    if (current && (current.row >= rowCount || current.col >= colCount)) {
      setEditing(null);
    }
  }, [rowCount, colCount]);

  // `accept` updates the history. It runs when the change is shown.
  const applyData = (next: SpreadsheetData, accept: () => void) => {
    if (isControlled) {
      pending.current = { data: next, accept };
    } else {
      knownData.current = next;
      accept();
      setInnerData(next);
    }
    onChange?.(next);
  };

  // Callers check a read only sheet first. Locked cells are skipped here.
  const commit = (updates: Iterable<CellUpdate>, nextSelection?: Selection) => {
    const next = writeCells(
      data,
      lockedCell ? skipLocked(updates, lockedCell) : updates,
    );
    if (nextSelection) {
      setSelection(nextSelection);
    }
    if (next === data) {
      return;
    }
    const snapshot = { data, selection };
    applyData(next, () => {
      const { undo } = history.current;
      undo.push(snapshot);
      if (undo.length > HISTORY_LIMIT) {
        undo.shift();
      }
      history.current.redo = [];
    });
  };
  const commitRef = useRef(commit);
  useSafeLayoutEffect(() => {
    commitRef.current = commit;
  });

  const announceLocked = (row: number, col: number) => {
    setNote({
      at: statsKey,
      locked: { row, col },
      text: t('spreadsheet.readOnlyCell', { address: cellAddress(row, col) }),
    });
  };

  const travel = (from: 'undo' | 'redo') => {
    if (sheetReadOnly) {
      return;
    }
    const snapshot = history.current[from].at(-1);
    if (!snapshot) {
      return;
    }
    // A paste or fill is one change. Leave the whole step available for
    // later if a cell has been locked since the edit.
    const blocked = lockedCell && lockedChange(data, snapshot.data, lockedCell);
    if (blocked) {
      announceLocked(blocked.row, blocked.col);
      return;
    }
    const current = { data, selection };
    const to = from === 'undo' ? 'redo' : 'undo';
    setSelection(snapshot.selection);
    applyData(snapshot.data, () => {
      setNote(null);
      history.current[from].pop();
      history.current[to].push(current);
    });
    scrollToCell(snapshot.selection.anchor);
  };

  const focusGrid = () => gridRef.current?.focus({ preventScroll: true });

  const select = (
    anchor: CellPosition,
    focus = anchor,
    scroll = true,
    whole?: Selection['whole'],
  ) => {
    const next = {
      anchor: clampPosition(anchor),
      focus: clampPosition(focus),
      whole,
    };
    setSelection(next);
    if (scroll) {
      scrollToCell(next.focus);
    }
  };

  // --- Editing ---------------------------------------------------------------

  const startEditing = (
    mode: Editing['mode'],
    draft?: string,
    origin: Editing['origin'] = 'cell',
  ) => {
    if (sheetReadOnly) {
      return;
    }
    if (isLocked(active.row, active.col)) {
      announceLocked(active.row, active.col);
      return;
    }
    scrollToCell(active);
    setEditing({
      row: active.row,
      col: active.col,
      draft: draft ?? cellText(data[active.row]?.[active.col], numberStyle),
      mode,
      origin,
    });
  };

  const commitEdit = (move?: { rows: number; cols: number }) => {
    const current = editingRef.current;
    if (!current) {
      return;
    }
    // An edit is never out of date here: the layout effects above close it
    // in the same commit that makes the sheet read only, smaller or new,
    // before any event can come.
    setEditing(null);
    const position = { row: current.row, col: current.col };
    const before = cellText(data[current.row]?.[current.col], numberStyle);
    const next = move
      ? clampPosition({
          row: current.row + move.rows,
          col: current.col + move.cols,
        })
      : position;
    if (current.draft !== before) {
      commit([{ ...position, value: typedCell(current.draft, numberStyle) }], {
        anchor: next,
        focus: next,
      });
    } else {
      setSelection({ anchor: next, focus: next });
    }
    // Only when the keys move on. A click elsewhere keeps the scroll.
    if (move) {
      scrollToCell(next);
    }
  };

  const cancelEdit = () => {
    setEditing(null);
  };

  // Puts the cursor in the cell editor when an edit starts in the cell.
  const editKey =
    editing?.origin === 'cell' ? `${editing.row}:${editing.col}` : null;
  useSafeLayoutEffect(() => {
    const input = editorRef.current;
    if (editKey && input && document.activeElement !== input) {
      input.focus({ preventScroll: true });
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }, [editKey]);

  // --- Actions on the selection ----------------------------------------------

  const clearSelection = () => {
    const updates: CellUpdate[] = [];
    const lastRow = Math.min(range.end.row, size.rows - 1);

    for (let row = range.start.row; row <= lastRow; row++) {
      const lastCol = Math.min(range.end.col, (data[row]?.length ?? 0) - 1);

      for (let col = range.start.col; col <= lastCol; col++) {
        if (hasContent(data, row, col)) {
          updates.push({ row, col, value: '' });
        }
      }
    }
    commit(updates);
  };

  const fillDown = () => {
    // One row fills from the row above, more rows from their first row.
    const source = isSingleCell || range.start.row === range.end.row;
    const sourceRow = source ? range.start.row - 1 : range.start.row;
    if (sourceRow < 0) {
      return;
    }
    const from = { row: sourceRow, col: range.start.col };
    const cells = readRange(data, {
      start: from,
      end: { row: sourceRow, col: range.end.col },
    });
    commit(tileCells(cells, { alignAt: from, target: range, sourceAt: from }));
  };

  // A copy of whole columns or rows stops at the end of the data. Other
  // ranges keep their size, also with empty cells at the end.
  const copyRange = (): CellRange => {
    const { whole } = selection;
    const allRows = whole === 'cols' || whole === 'all';
    const allCols = whole === 'rows' || whole === 'all';
    return {
      start: range.start,
      end: {
        row: allRows
          ? Math.max(range.start.row, Math.min(range.end.row, size.rows - 1))
          : range.end.row,
        col: allCols
          ? Math.max(range.start.col, Math.min(range.end.col, size.cols - 1))
          : range.end.col,
      },
    };
  };

  // A copy or cut from the grid. The cells are cleared after the clipboard
  // has the copy.
  const onClipboardCopy = (event: ClipboardEvent, cut: boolean) => {
    const copyTarget = copyTargetRef.current!;
    if (event.target !== event.currentTarget && event.target !== copyTarget) {
      return;
    }
    // Only our own selection from Ctrl+C. A selection the user made on the
    // page stays.
    const pageSelection = window.getSelection();
    if (
      pageSelection?.anchorNode &&
      copyTarget.contains(pageSelection.anchorNode)
    ) {
      pageSelection.removeAllRanges();
    }
    if (event.defaultPrevented) {
      return;
    }
    const source = copyRange();
    const cells = readRange(data, source);
    const texts = cells.map((rowCells, i) =>
      rowCells.map((_, j) =>
        engine.getText(source.start.row + i, source.start.col + j),
      ),
    );
    const clip: Clip = {
      id: `${clipSession}-${++clipCount}`,
      text: toTsv(texts),
      cells,
      origin: source.start,
      cut,
    };
    event.clipboardData.setData('text/plain', clip.text);
    event.clipboardData.setData('text/html', toHtmlTable(texts, clip.id));
    event.clipboardData.setData(CLIP_TYPE, clip.id);
    event.preventDefault();
    lastClip = clip;
    if (cut) {
      clearSelection();
    }
  };

  // Safari only sends a copy event when some text is selected. So Ctrl+C
  // selects a hidden text in the grid first, and the browser does the rest.
  const selectCopyTarget = () => {
    window.getSelection()?.selectAllChildren(copyTargetRef.current!);
  };

  const paste = (event: ClipboardEvent | globalThis.ClipboardEvent) => {
    if (event.defaultPrevented || !event.clipboardData) {
      return;
    }
    event.preventDefault();
    if (sheetReadOnly) {
      return;
    }
    const clipboardData = event.clipboardData;
    const text = clipboardData.getData('text/plain');
    const clip = lastClip;
    // Our own copy keeps the formulas. Other apps, or only text, give the
    // values. Headless Firefox drops our own type, but keeps the HTML.
    // HTML can come back from an editor that kept the table's id, so there
    // the text must be unchanged too. Windows can change the line ends.
    const ownType = clipboardData.getData(CLIP_TYPE);
    const sameText = (a: string, b: string) =>
      a.replace(/\r\n?/g, '\n') === b.replace(/\r\n?/g, '\n');
    const own =
      clip != null &&
      (ownType
        ? ownType === clip.id
        : clipIdFromHtml(clipboardData.getData('text/html')) === clip.id &&
          sameText(text, clip.text));
    const cells: SpreadsheetCell[][] = own
      ? clip!.cells
      : parseTsv(text).map((row) =>
          row.map((cell) => typedCell(cell, numberStyle)),
        );
    const height = cells.length;
    // A loop, since Math.max(...rows) fails with 100 000 rows.
    let width = 0;

    for (const row of cells) {
      width = Math.max(width, row.length);
    }
    if (height === 0 || width === 0) {
      return;
    }
    // Fill the selection when it fits a whole number of copies, like Excel.
    const selectedRows = range.end.row - range.start.row + 1;
    const selectedCols = range.end.col - range.start.col + 1;
    const fits = selectedRows % height === 0 && selectedCols % width === 0;
    // Without a set `rowCount` or `columnCount`, the sheet grows to fit.
    const target: CellRange = fits
      ? range
      : {
          start: range.start,
          end: {
            row:
              Math.min(
                range.start.row + height,
                rowCountProp == null ? Infinity : rowCount,
              ) - 1,
            col:
              Math.min(
                range.start.col + width,
                columnCountProp == null ? MAX_COLUMNS : colCount,
              ) - 1,
          },
        };
    commit(
      tileCells(cells, {
        alignAt: target.start,
        target,
        sourceAt: own && !clip!.cut ? clip!.origin : null,
        width,
        data,
      }),
      { anchor: target.start, focus: target.end },
    );
  };

  // Firefox can send a paste to the old selection or to the body, even
  // with focus on the grid. Let the sheet's capture handlers run once.
  const pasteHandlers = {
    paste,
    capture: props.onPasteCapture,
    bubble: props.onPaste,
  };
  const pasteRef = useRef(pasteHandlers);
  useSafeLayoutEffect(() => {
    pasteRef.current = pasteHandlers;
  });

  useSafeLayoutEffect(() => {
    const el = gridRef.current!;
    const doc = el.ownerDocument;
    const sheet = sheetRef.current!;
    const onDocumentPaste = (event: globalThis.ClipboardEvent) => {
      if (
        doc.activeElement !== el ||
        el.contains(event.target as Node) ||
        event.defaultPrevented ||
        !event.clipboardData
      ) {
        return;
      }

      const { paste: applyPaste, capture, bubble } = pasteRef.current;
      // A paste on the formula bar already went through the sheet.
      if (sheet.contains(event.target as Node)) {
        applyPaste(event);
        return;
      }

      // Only the sheet missed the paste. Give its React handlers the grid
      // as target, without dispatching a second event through the page.
      let stopped = false;
      const local: ClipboardEvent<HTMLDivElement> = {
        nativeEvent: event,
        clipboardData: event.clipboardData,
        currentTarget: sheet,
        target: el,
        type: event.type,
        timeStamp: event.timeStamp,
        isTrusted: event.isTrusted,
        bubbles: event.bubbles,
        cancelable: event.cancelable,
        eventPhase: Event.CAPTURING_PHASE,
        get defaultPrevented() {
          return event.defaultPrevented;
        },
        preventDefault: () => event.preventDefault(),
        isDefaultPrevented: () => event.defaultPrevented,
        stopPropagation: () => {
          stopped = true;
          event.stopPropagation();
        },
        isPropagationStopped: () => stopped,
        persist() {},
      };
      capture?.(local);
      if (!local.isPropagationStopped()) {
        applyPaste(event);
        local.eventPhase = Event.BUBBLING_PHASE;
        bubble?.(local);
      }
    };
    doc.addEventListener('paste', onDocumentPaste);
    return () => doc.removeEventListener('paste', onDocumentPaste);
  }, []);

  // --- Keyboard --------------------------------------------------------------

  // Ctrl and an arrow jumps to the edge of the data, like in Excel.
  const jump = (from: CellPosition, rows: number, cols: number) => {
    const inside = (row: number, col: number) =>
      row >= 0 && row < rowCount && col >= 0 && col < colCount;

    const filled = (row: number, col: number) => hasContent(data, row, col);
    let { row, col } = from;
    if (!inside(row + rows, col + cols)) {
      return from;
    }
    if (filled(row, col) && filled(row + rows, col + cols)) {
      while (inside(row + rows, col + cols) && filled(row + rows, col + cols)) {
        row += rows;
        col += cols;
      }
    } else {
      row += rows;
      col += cols;
      while (!filled(row, col) && inside(row + rows, col + cols)) {
        row += rows;
        col += cols;
      }
    }
    return { row, col };
  };

  const move = (rows: number, cols: number, extend: boolean, far: boolean) => {
    const from = extend ? clampPosition(selection.focus) : active;
    const to = far
      ? jump(from, rows, cols)
      : clampPosition({ row: from.row + rows, col: from.col + cols });
    if (extend) {
      select(active, to);
    } else {
      select(to);
    }
  };

  const onGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Keys in the cell editor bubble up here. It handles them itself.
    if (event.defaultPrevented || event.target !== event.currentTarget) {
      return;
    }
    const ctrl = event.ctrlKey || event.metaKey;
    const { shiftKey } = event;
    const handled = () => event.preventDefault();

    // Alt, Shift and Left or Right changes the width of the active column,
    // and with 0 it gets its first width back. `code`, since Option and
    // Shift make another character of the 0 on a Mac.
    if (event.altKey && shiftKey && !ctrl) {
      const step =
        event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (step !== 0) {
        handled();
        const width = offsets[active.col + 1] - offsets[active.col];
        return resizeColumn(active.col, width + step * COLUMN_WIDTH_STEP);
      }
      if (event.code === 'Digit0') {
        handled();
        return resizeColumn(active.col, null);
      }
    }

    switch (event.key) {
      case 'ArrowUp':
        handled();
        return move(-1, 0, shiftKey, ctrl);
      case 'ArrowDown':
        handled();
        return move(1, 0, shiftKey, ctrl);
      case 'ArrowLeft':
        handled();
        return move(0, -1, shiftKey, ctrl);
      case 'ArrowRight':
        handled();
        return move(0, 1, shiftKey, ctrl);
      case 'PageUp':
      case 'PageDown': {
        handled();
        const rows = (event.key === 'PageUp' ? -1 : 1) * pageRows();
        return move(rows, 0, shiftKey, false);
      }
      case 'Home': {
        handled();
        const to = ctrl ? { row: 0, col: 0 } : { row: active.row, col: 0 };
        return shiftKey ? select(active, to) : select(to);
      }
      case 'End': {
        handled();
        const to = ctrl
          ? { row: size.rows - 1, col: size.cols - 1 }
          : { row: active.row, col: colCount - 1 };
        return shiftKey ? select(active, to) : select(to);
      }
      case 'Enter':
      case 'F2':
        handled();
        return startEditing('edit');
      case 'Delete':
      case 'Backspace':
        handled();
        return sheetReadOnly ? undefined : clearSelection();
      case 'Escape':
        if (!isSingleCell) {
          handled();
          event.stopPropagation();
          select(active);
        }
        return;
    }

    const key = event.key.toLowerCase();
    if (ctrl && !event.altKey) {
      if (key === 'a') {
        handled();
        // Without a scroll, like Excel, so the active cell stays on
        // screen, and screen readers keep it.
        select(
          { row: 0, col: 0 },
          { row: rowCount - 1, col: colCount - 1 },
          false,
          'all',
        );
      } else if (key === 'z') {
        handled();
        travel(shiftKey ? 'redo' : 'undo');
      } else if (key === 'y') {
        handled();
        travel('redo');
      } else if (key === 'd' && !sheetReadOnly) {
        handled();
        fillDown();
      } else if (key === 'c' || key === 'x') {
        selectCopyTarget();
      }
      return;
    }
    // A letter or a digit starts an edit that replaces the cell. AltGr is
    // Ctrl and Alt on Windows, so it is let through above.
    if (event.key.length === 1 && !event.metaKey && !sheetReadOnly) {
      handled();
      startEditing('enter', event.key);
    }
  };

  const onEditorKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const current = editingRef.current;
    if (
      !current ||
      event.defaultPrevented ||
      isComposingKey(event.nativeEvent)
    ) {
      return;
    }
    const field = event.currentTarget;
    // Alt+Enter puts a new line in the cell, like in Excel.
    if (event.key === 'Enter' && event.altKey) {
      event.preventDefault();
      field.setRangeText('\n', field.selectionStart, field.selectionEnd, 'end');
      setEditing({ ...current, draft: field.value });
      return;
    }
    // Tab in the formula bar moves the focus as usual, so Shift+Tab can
    // leave the sheet.
    if (event.key === 'Tab' && field === formulaInputRef.current) {
      commitEdit();
      return;
    }
    const done = (to?: { rows: number; cols: number }) => {
      event.preventDefault();
      event.stopPropagation();
      commitEdit(to);
      focusGrid();
    };
    switch (event.key) {
      case 'Enter':
        return done({ rows: event.shiftKey ? -1 : 1, cols: 0 });
      case 'Tab':
        return done({ rows: 0, cols: event.shiftKey ? -1 : 1 });
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        cancelEdit();
        focusGrid();
        return;
    }
    if (current.mode === 'enter' && current.origin === 'cell') {
      const arrows: Record<string, [number, number]> = {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
      };
      const arrow = arrows[event.key];
      if (arrow) {
        done({ rows: arrow[0], cols: arrow[1] });
      }
    }
  };

  const onEditorBlur = (event: FocusEvent<HTMLTextAreaElement>) => {
    // Moving between the cell and the formula bar keeps the edit going.
    const to = event.relatedTarget;
    const keep =
      to != null &&
      (to === editorRef.current || to === formulaInputRef.current);
    if (!keep) {
      commitEdit();
    }
  };

  // --- Pointer ---------------------------------------------------------------

  const positionAt = (target: EventTarget | null): CellPosition | null => {
    const el = target instanceof Element ? target : null;
    const cell = el?.closest<HTMLElement>('[data-col]');
    const row = cell?.closest<HTMLElement>('[data-row]');
    if (!cell || !row || !gridRef.current?.contains(cell)) {
      return null;
    }
    return { row: Number(row.dataset.row), col: Number(cell.dataset.col) };
  };

  // Rows -1 is the column headers, and column -1 the row headers.
  const selectAt = (position: CellPosition, extend: boolean): DragMode => {
    const { row, col } = position;
    const lastRow = rowCount - 1;
    const lastCol = colCount - 1;
    if (row < 0 && col < 0) {
      select({ row: 0, col: 0 }, { row: lastRow, col: lastCol }, false, 'all');
      return 'cells';
    }
    if (row < 0) {
      const from = extend ? active.col : col;
      select({ row: 0, col: from }, { row: lastRow, col }, false, 'cols');
      return 'cols';
    }
    if (col < 0) {
      const from = extend ? active.row : row;
      select({ row: from, col: 0 }, { row, col: lastCol }, false, 'rows');
      return 'rows';
    }
    if (extend) {
      select(active, position, false);
    } else {
      select(position, position, false);
    }
    return 'cells';
  };

  // Follows the pointer while the user drags, also outside the grid. The
  // element under the pointer is looked up, because touch keeps sending
  // events to the element the drag started on.
  const startDrag = (mode: DragMode, down: PointerEvent<HTMLDivElement>) => {
    const { pointerId, pointerType, clientX, clientY } = down;
    // The finger-sized fill area can cover the middle of a narrow cell.
    // Allow a little movement on a tap before turning it into a fill.
    const handle = mode === 'fill' ? down.currentTarget : null;
    let tap = handle && pointerType === 'touch';
    const cellUnder = (event: globalThis.PointerEvent) =>
      positionAt(
        document
          .elementsFromPoint?.(event.clientX, event.clientY)
          .find((el) => el !== handle) ?? event.target,
      );
    drag.current?.stop();
    const lastRow = rowCount - 1;
    const lastCol = colCount - 1;
    const onMove = (event: globalThis.PointerEvent) => {
      if (event.pointerId !== pointerId) {
        return;
      }
      if (tap) {
        if (Math.hypot(event.clientX - clientX, event.clientY - clientY) < 8) {
          return;
        }
        tap = false;
      }
      const position = cellUnder(event);
      if (!position) {
        return;
      }
      const { row, col } = position;
      if (mode === 'fill') {
        fillTargetRef.current = fillRangeTo(position);
        setFillTarget(fillTargetRef.current);
      } else if (mode === 'cols' && col >= 0) {
        setSelection((current) => ({
          ...current,
          focus: { row: lastRow, col },
        }));
      } else if (mode === 'rows' && row >= 0) {
        setSelection((current) => ({
          ...current,
          focus: { row, col: lastCol },
        }));
      } else if (mode === 'cells' && row >= 0 && col >= 0) {
        setSelection((current) =>
          samePosition(current.focus, position)
            ? current
            : { anchor: current.anchor, focus: position },
        );
      }
    };

    const stop = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      drag.current = null;
      fillTargetRef.current = null;
      setFillTarget(null);
      setSelecting(false);
    };

    const onCancel = (event: globalThis.PointerEvent) => {
      if (event.pointerId === pointerId) {
        stop();
      }
    };

    // A change to the data or the size stops the drag first, so the state
    // this function sees is still current. The locks can change during the
    // drag, so the latest `commit` writes the cells.
    const onUp = (event: globalThis.PointerEvent) => {
      if (event.pointerId !== pointerId) {
        return;
      }
      const target = fillTargetRef.current;
      stop();
      if (tap) {
        const position = cellUnder(event);
        if (position) {
          tapCell(position);
        }
        return;
      }
      if (target) {
        const cells = readRange(data, range);
        commitRef.current(
          tileCells(cells, {
            alignAt: range.start,
            target,
            sourceAt: range.start,
          }),
          {
            anchor: target.start,
            focus: target.end,
          },
        );
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    drag.current = { mode, stop };
    setSelecting(mode !== 'fill');
  };

  // The fill handle extends the selection down, up, left or right, whichever
  // way the pointer moved most.
  const fillRangeTo = (position: CellPosition): CellRange | null => {
    if (
      position.row < 0 ||
      position.col < 0 ||
      inRange(range, position.row, position.col)
    ) {
      return null;
    }
    const rowDistance =
      position.row > range.end.row
        ? position.row - range.end.row
        : Math.max(0, range.start.row - position.row);
    const colDistance =
      position.col > range.end.col
        ? position.col - range.end.col
        : Math.max(0, range.start.col - position.col);
    if (rowDistance >= colDistance) {
      return {
        start: {
          row: Math.min(range.start.row, position.row),
          col: range.start.col,
        },
        end: { row: Math.max(range.end.row, position.row), col: range.end.col },
      };
    }
    return {
      start: {
        row: range.start.row,
        col: Math.min(range.start.col, position.col),
      },
      end: { row: range.end.row, col: Math.max(range.end.col, position.col) },
    };
  };

  const onGridPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    lastPointerType.current = event.pointerType;
    if (
      event.button !== 0 ||
      editorRef.current?.contains(event.target as Node)
    ) {
      return;
    }
    const position = positionAt(event.target);
    if (!position) {
      return;
    }
    const current = editingRef.current;
    // Clicking a cell while typing a formula after an operator, like
    // `=A1+` or `=SUM(A1, `, adds the address of the cell, like in Excel.
    if (
      current &&
      event.pointerType === 'mouse' &&
      position.row >= 0 &&
      position.col >= 0 &&
      /^=(.*[=+\-*/^(,;:<>&])?\s*$/.test(current.draft)
    ) {
      event.preventDefault();
      setEditing({
        ...current,
        draft: current.draft + cellAddress(position.row, position.col),
      });
      return;
    }
    if (current) {
      commitEdit();
    }
    // Touch waits for the click, so a swipe scrolls instead of selecting.
    if (event.pointerType !== 'mouse') {
      return;
    }
    event.preventDefault();
    focusGrid();
    startDrag(selectAt(position, event.shiftKey), event);
  };

  const onGridClick = (event: MouseEvent<HTMLDivElement>) => {
    if (lastPointerType.current === 'mouse') {
      return;
    }
    const position = positionAt(event.target);
    if (!position || editorRef.current?.contains(event.target as Node)) {
      return;
    }
    tapCell(position);
  };

  const tapCell = (position: CellPosition) => {
    // A tap on the active cell edits it. flushSync shows the editor while
    // the tap is still going on, so phones open the keyboard.
    if (
      isSingleCell &&
      samePosition(position, active) &&
      !sheetReadOnly &&
      !editingRef.current
    ) {
      flushSync(() => startEditing('edit'));
      return;
    }
    selectAt(position, false);
  };

  const onGridDoubleClick = (event: MouseEvent<HTMLDivElement>) => {
    const position = positionAt(event.target);
    if (
      position &&
      position.row >= 0 &&
      position.col >= 0 &&
      lastPointerType.current === 'mouse' &&
      !editorRef.current?.contains(event.target as Node)
    ) {
      flushSync(() => startEditing('edit'));
    }
  };

  const onFillHandlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    lastPointerType.current = event.pointerType;
    startDrag('fill', event);
  };

  // The drag that resizes a column. `end` removes its listeners and, with
  // `commitWidth`, tells the parent the width it showed.
  const resizePointerRef = useRef<{
    handle: HTMLDivElement;
    end: (commitWidth: boolean) => void;
  } | null>(null);

  useEffect(() => () => resizePointerRef.current?.end(false), []);

  const onResizePointerDown = (
    event: PointerEvent<HTMLDivElement>,
    col: number,
  ) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    // A handle that left the DOM mid-drag (virtualized header) never gets its
    // pointerup, so its lock must not block new resizes. End that drag first.
    if (resizePointerRef.current?.handle.isConnected) {
      return;
    }
    resizePointerRef.current?.end(true);
    const handle = event.currentTarget;
    const doc = handle.ownerDocument;
    handle.setPointerCapture?.(event.pointerId);
    const startX = event.clientX;
    const before = offsets[col + 1] - offsets[col];
    let width = before;
    const onMove = (moveEvent: globalThis.PointerEvent) => {
      if (moveEvent.pointerId !== event.pointerId) {
        return;
      }
      width = Math.max(
        MIN_COLUMN_WIDTH,
        Math.round(before + moveEvent.clientX - startX),
      );
      setResized((current) =>
        current[col] === width ? current : { ...current, [col]: width },
      );
    };

    const end = (commitWidth: boolean) => {
      resizePointerRef.current = null;
      handle.removeEventListener('pointermove', onMove);
      doc.removeEventListener('pointerup', onUp, true);
      doc.removeEventListener('pointercancel', onUp, true);
      doc.removeEventListener('lostpointercapture', onUp, true);
      if (commitWidth && width !== before) {
        onColumnResize?.(col, width);
      }
    };

    const onUp = (upEvent: globalThis.PointerEvent) => {
      if (upEvent.pointerId === event.pointerId) {
        end(true);
      }
    };
    resizePointerRef.current = { handle, end };
    handle.addEventListener('pointermove', onMove);
    // Listen on ownerDocument in capture phase so a virtualized header that
    // unmounts mid-drag still cleans up and commits the visible width.
    doc.addEventListener('pointerup', onUp, true);
    doc.addEventListener('pointercancel', onUp, true);
    doc.addEventListener('lostpointercapture', onUp, true);
  };

  const resetColumnWidth = (col: number) => {
    setResized(({ [col]: _, ...rest }) => rest);
    onColumnResize?.(col, startWidth(col));
  };

  // A resize with the keys. `null` gives the column its first width back.
  // The pointer shows the new width, the keys also say it.
  const resizeColumn = (col: number, to: number | null) => {
    const width = Math.max(MIN_COLUMN_WIDTH, to ?? startWidth(col));
    if (to == null) {
      resetColumnWidth(col);
    } else {
      setResized((current) => ({ ...current, [col]: width }));
      onColumnResize?.(col, width);
    }
    setNote({
      at: statsKey,
      text: t('spreadsheet.columnWidth', { column: columnName(col), width }),
    });
  };

  // --- Formula bar -----------------------------------------------------------

  const activeText = cellText(data[active.row]?.[active.col], numberStyle);

  const onNameKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.defaultPrevented) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const [first, second] = event.currentTarget.value.split(':') as [
        string,
        string?,
      ];
      const start = parseCellAddress(first);
      const end = second === undefined ? start : parseCellAddress(second);
      setNameDraft(null);
      if (start && end) {
        select(start, end, false);
        scrollToCell(start);
      }
      focusGrid();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setNameDraft(null);
      focusGrid();
    }
  };

  // --- Status bar ------------------------------------------------------------

  // Small selections are summed at once. Big ones are summed a chunk at a
  // time between frames, so the page takes input while it works. A new
  // selection or new data starts over, and an old sum is never shown.
  const { row: top, col: left } = range.start;
  const { row: bottom, col: right } = range.end;
  const statsKey = `${top}:${left}:${bottom}:${right}`;
  // A note must not come back on returning to an earlier selection.
  if (
    note &&
    (note.at !== statsKey ||
      (note.locked && !isLocked(note.locked.row, note.locked.col)))
  ) {
    setNote(null);
  }

  const lastStatsRow = Math.min(bottom, data.length - 1);
  const smallStats =
    (lastStatsRow - top + 1) * (right - left + 1) <= STATS_AT_ONCE_CELLS;

  const syncStats = useMemo(() => {
    if (!statusBar || !smallStats) {
      return null;
    }
    const stats = { sum: 0, numbers: 0, count: 0 };

    for (let row = top; row <= lastStatsRow; row++) {
      addRowStats(stats, engine, data, row, left, right);
    }
    return stats;
  }, [statusBar, smallStats, engine, data, top, lastStatsRow, left, right]);

  const [bigStats, setBigStats] = useState<{
    key: string;
    engine: SpreadsheetEngine;
    stats: Stats;
  } | null>(null);
  useEffect(() => {
    if (!statusBar || smallStats) {
      return;
    }
    const stats = { sum: 0, numbers: 0, count: 0 };
    const width = right - left + 1;
    let row = top;
    const step = () => {
      for (
        let cells = 0;
        row <= lastStatsRow && cells < STATS_CHUNK_CELLS;
        cells += width
      ) {
        addRowStats(stats, engine, data, row++, left, right);
      }
      if (row > lastStatsRow) {
        setBigStats({ key: statsKey, engine, stats });
      } else {
        timer = setTimeout(step);
      }
    };
    let timer = setTimeout(step);
    return () => clearTimeout(timer);
  }, [
    statusBar,
    smallStats,
    engine,
    data,
    statsKey,
    top,
    lastStatsRow,
    left,
    right,
  ]);
  // A selection in one column shows the sum in the format of the column.
  const statsFormat = left === right ? formats[left] : undefined;
  const formatStat = (number: number) =>
    statsFormat
      ? statsFormat.format(number)
      : formatSpreadsheetValue(number, numberStyle);
  const stats = smallStats
    ? syncStats
    : bigStats?.key === statsKey && bigStats.engine === engine
      ? bigStats.stats
      : null;

  // --- Render ----------------------------------------------------------------

  // Screen readers do not all read the headers of the active cell, and say
  // nothing for an empty one. So its name has the address too.
  const activeLabel = t('spreadsheet.cell', {
    value: displayText(engine, formats, active.row, active.col),
    address: cellAddress(active.row, active.col),
  }).trim();

  const rows: ReactNode[] = [];

  for (let row = visible.firstRow; row <= visible.lastRow; row++) {
    const rowSelected = row >= range.start.row && row <= range.end.row;
    rows.push(
      <SpreadsheetRow
        key={row}
        row={row}
        engine={engine}
        firstCol={visible.firstCol}
        lastCol={visible.lastCol}
        offsets={offsets}
        rowHeight={rowHeight}
        selectedFrom={rowSelected ? range.start.col : -1}
        selectedTo={rowSelected ? range.end.col : -1}
        activeCol={row === active.row ? active.col : -1}
        activeId={activeId}
        activeLabel={row === active.row ? activeLabel : undefined}
        locked={locks?.[row - firstRow]}
        formats={formats}
      />,
    );
  }

  const columnHeaders: ReactNode[] = [];

  for (let col = visible.firstCol; col <= visible.lastCol; col++) {
    const selected = col >= range.start.col && col <= range.end.col;
    const title = columns?.[col]?.title;
    columnHeaders.push(
      <div
        key={col}
        role="columnheader"
        aria-colindex={col + 2}
        data-col={col}
        data-selected={selected || undefined}
        className={styles.columnHeader}
        style={{ width: offsets[col + 1] - offsets[col] }}
      >
        <span className={styles.columnLetter}>{columnName(col)}</span>
        {/* The space keeps the names apart for screen readers. A flex box
            does not show it. */}
        {title && ' '}
        {title && (
          <span className={styles.columnTitle} title={title}>
            {title}
          </span>
        )}
        <div
          aria-hidden
          className={styles.resizeHandle}
          onPointerDown={(event) => onResizePointerDown(event, col)}
          onDoubleClick={(event) => {
            event.stopPropagation();
            resetColumnWidth(col);
          }}
        />
      </div>,
    );
  }

  const rect = (area: CellRange): CSSProperties => ({
    top: area.start.row * rowHeight,
    left: rowHeaderWidth + offsets[area.start.col],
    width: offsets[area.end.col + 1] - offsets[area.start.col],
    height: (area.end.row - area.start.row + 1) * rowHeight,
  });

  const activeVisible =
    active.row >= visible.firstRow &&
    active.row <= visible.lastRow &&
    active.col >= visible.firstCol &&
    active.col <= visible.lastCol;

  const cssVariables = {
    '--spreadsheet-row-height': `${rowHeight}px`,
    '--spreadsheet-row-header-width': `${rowHeaderWidth}px`,
  } as CSSProperties;

  return (
    <div
      ref={mergedRef}
      {...props}
      className={cx(styles.root, className)}
      style={{ ...cssVariables, ...props.style }}
    >
      {formulaBar && (
        <div className={styles.formulaBar}>
          <input
            aria-label={t('spreadsheet.cellAddress')}
            className={styles.nameBox}
            value={nameDraft ?? rangeAddress(range)}
            onChange={(event) => setNameDraft(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
            onBlur={() => setNameDraft(null)}
            onKeyDown={onNameKeyDown}
            spellCheck={false}
            autoComplete="off"
          />
          <span aria-hidden className={styles.fx}>
            ƒx
          </span>
          <textarea
            ref={formulaInputRef}
            aria-label={t('spreadsheet.cellContent')}
            className={styles.formulaInput}
            rows={Math.min(
              lineCount(
                editing &&
                  editing.row === active.row &&
                  editing.col === active.col
                  ? editing.draft
                  : activeText,
              ),
              4,
            )}
            wrap="off"
            value={
              editing &&
              editing.row === active.row &&
              editing.col === active.col
                ? editing.draft
                : activeText
            }
            readOnly={isLocked(active.row, active.col)}
            onFocus={() => {
              const current = editingRef.current;
              if (current) {
                setEditing({ ...current, origin: 'bar', mode: 'edit' });
              } else {
                startEditing('edit', undefined, 'bar');
              }
            }}
            onChange={(event) => {
              const draft = event.target.value;
              const current = editingRef.current;
              if (current) {
                setEditing({ ...current, draft });
              } else if (!isLocked(active.row, active.col)) {
                // The edit was closed while the bar kept the focus, like
                // when the parent gave another file. Typing starts anew.
                setEditing({
                  row: active.row,
                  col: active.col,
                  draft,
                  mode: 'edit',
                  origin: 'bar',
                });
              }
            }}
            onKeyDown={onEditorKeyDown}
            onBlur={onEditorBlur}
            spellCheck={false}
            autoComplete="off"
          />
        </div>
      )}
      <div
        ref={gridRef}
        role="grid"
        tabIndex={0}
        aria-label={label ?? t('spreadsheet.label')}
        aria-rowcount={rowCount + 1}
        aria-colcount={colCount + 1}
        aria-multiselectable
        aria-readonly={sheetReadOnly || undefined}
        aria-activedescendant={activeVisible && !editing ? activeId : undefined}
        className={styles.grid}
        onScroll={onScroll}
        onKeyDown={onGridKeyDown}
        onPointerDown={onGridPointerDown}
        onClick={onGridClick}
        onDoubleClick={onGridDoubleClick}
        onCopy={(event) => onClipboardCopy(event, false)}
        onCut={(event) => onClipboardCopy(event, !sheetReadOnly)}
        onPaste={(event) => {
          if (event.target === event.currentTarget) {
            paste(event);
          }
        }}
      >
        <span ref={copyTargetRef} aria-hidden className={styles.copyTarget}>
          {' '}
        </span>
        <div
          role="presentation"
          className={styles.content}
          style={{ width: totalWidth, height: totalHeight }}
        >
          <div
            role="row"
            aria-rowindex={1}
            data-row={-1}
            className={styles.headerRow}
            style={{ width: totalWidth, height: headerHeight }}
          >
            <div
              role="columnheader"
              aria-colindex={1}
              data-col={-1}
              className={styles.corner}
            >
              {/* Text, not a label, since a header needs text. */}
              <VisuallyHidden>{t('spreadsheet.selectAll')}</VisuallyHidden>
            </div>
            <div
              role="presentation"
              className={styles.spacer}
              style={{ width: offsets[visible.firstCol] }}
            />
            {columnHeaders}
          </div>
          <div
            role="rowgroup"
            className={styles.body}
            style={{ width: totalWidth, height: rowCount * rowHeight }}
          >
            {rows}
            {!isSingleCell && (
              <div
                aria-hidden
                className={styles.selection}
                style={rect(range)}
              />
            )}
            <div
              aria-hidden
              className={styles.activeCell}
              style={rect({ start: active, end: active })}
            />
            {fillTarget && (
              <div
                aria-hidden
                className={styles.fillPreview}
                style={rect(fillTarget)}
              />
            )}
            {!sheetReadOnly && !editing && !selecting && (
              <div
                aria-hidden
                data-testid="spreadsheet-fill-handle"
                className={styles.fillHandle}
                style={{
                  top: (range.end.row + 1) * rowHeight,
                  left: rowHeaderWidth + offsets[range.end.col + 1],
                }}
                onPointerDown={onFillHandlePointerDown}
              />
            )}
            {editing && editing.row < rowCount && editing.col < colCount && (
              // A grid may only have rows with cells in it. This row takes
              // no room, and tells screen readers which cell the field is
              // in.
              <div role="row" aria-rowindex={editing.row + 2}>
                <div role="gridcell" aria-colindex={editing.col + 2}>
                  <textarea
                    ref={editorRef}
                    aria-label={t('spreadsheet.editCell', {
                      address: cellAddress(editing.row, editing.col),
                    })}
                    className={styles.editor}
                    rows={1}
                    wrap="off"
                    style={{
                      ...rect({
                        start: { row: editing.row, col: editing.col },
                        end: { row: editing.row, col: editing.col },
                      }),
                      // Grows with the lines of the cell, up to 8, and scrolls
                      // after that.
                      height:
                        Math.min(lineCount(editing.draft), 8) *
                          (rowHeight - 4) +
                        4,
                    }}
                    value={editing.draft}
                    onChange={(event) =>
                      setEditing({
                        ...editingRef.current!,
                        draft: event.target.value,
                      })
                    }
                    onFocus={() => {
                      const current = editingRef.current;
                      if (current && current.origin !== 'cell') {
                        setEditing({ ...current, origin: 'cell' });
                      }
                    }}
                    onKeyDown={onEditorKeyDown}
                    onBlur={onEditorBlur}
                    spellCheck={false}
                    autoComplete="off"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Shift and an arrow keeps the active cell, so screen readers say
          nothing by themselves when the selection grows or shrinks. */}
      <VisuallyHidden aria-live="polite">
        {note
          ? note.text
          : !isSingleCell &&
            t('spreadsheet.selected', { range: rangeAddress(range) })}
      </VisuallyHidden>
      {/* Stays while the stats of a big selection are summed, so the page
          does not jump. */}
      {statusBar && (
        <div className={styles.statusBar}>
          {stats && stats.numbers > 1 && (
            <>
              <span>
                {t('spreadsheet.sum', { value: formatStat(stats.sum) })}
              </span>
              <span>
                {t('spreadsheet.average', {
                  value: formatStat(stats.sum / stats.numbers),
                })}
              </span>
            </>
          )}
          {stats && stats.count > 1 && (
            <span>
              {t('spreadsheet.count', {
                value: formatSpreadsheetValue(stats.count, numberStyle),
              })}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * A spreadsheet like Excel: formulas, selection with mouse, touch and
 * keyboard, copy and paste with other spreadsheet apps, undo, fill and
 * resizable columns. Only the cells on screen are rendered, so a sheet with
 * 100 000 rows scrolls as fast as one with 10.
 *
 * The words in it follow its own `locale` too, like the dates.
 */
export function Spreadsheet(props: SpreadsheetProps) {
  return (
    <LocaleTexts locale={props.locale}>
      <SpreadsheetContent {...props} />
    </LocaleTexts>
  );
}
