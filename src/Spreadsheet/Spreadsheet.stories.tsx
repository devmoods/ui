import { useMemo, useState } from 'react';

import {
  createSpreadsheetEngine,
  formulaFunctionNames,
  type SpreadsheetData,
} from './formula';
import { Spreadsheet, type SpreadsheetColumn } from './Spreadsheet';

import { Button } from '../Button';
import { formatCurrency } from '../format';
import { Stack } from '../Layout';
import { Stat } from '../Stat';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from '../storybook/Playground';

export const category = 'forms';

const BUDGET: SpreadsheetData = [
  ['Item', 'Jan', 'Feb', 'Mar', 'Total'],
  ['Rent', 12000, 12000, 12000, '=SUM(B2:D2)'],
  ['Food', 4200, 3900, 4600, '=SUM(B3:D3)'],
  ['Transport', 900, 1150, 870, '=SUM(B4:D4)'],
  ['Fun', 1500, 2400, 800, '=SUM(B5:D5)'],
  ['Total', '=SUM(B2:B5)', '=SUM(C2:C5)', '=SUM(D2:D5)', '=SUM(E2:E5)'],
  [],
  ['Biggest month', '=MAX(B6:D6)'],
  ['Average month', '=ROUND(AVERAGE(B6:D6), 0)'],
  ['Over 20 000?', '=IF(B9>20000, "Yes", "No")'],
];

export function Playground() {
  const [readOnly, setReadOnly] = useState<'no' | 'labels' | 'yes'>('no');
  const [formulaBar, setFormulaBar] = useState<'yes' | 'no'>('yes');
  const [statusBar, setStatusBar] = useState<'yes' | 'no'>('yes');
  const [rowHeight, setRowHeight] = useState<'32' | '26' | '40'>('32');
  const [locale, setLocale] = useState<'en' | 'nb'>('en');

  const code = jsx('Spreadsheet', [
    'defaultValue={budget}',
    readOnly === 'yes' && 'readOnly',
    readOnly === 'labels' &&
      'readOnly={(row, col) => row === 0 || col === 0 || col === 4 || row === 5}',
    'columns={[{ width: 130 }]}',
    formulaBar === 'no' && 'formulaBar={false}',
    statusBar === 'no' && 'statusBar={false}',
    rowHeight !== '32' && `rowHeight={${rowHeight}}`,
    locale !== 'en' && `locale="${locale}"`,
  ]);

  return (
    <>
      <Intro>
        Spreadsheet is a grid of cells like Excel. Type in a cell, or start with
        = for a formula, like =SUM(B2:D2). Drag or hold Shift to select, and
        copy and paste to and from Excel or Google Sheets. Drag the small square
        in the corner of the selection to fill. Only the cells on screen are
        rendered, so it stays fast with 100 000 rows. To stop a cut before it
        clears cells, call <code>preventDefault()</code> in{' '}
        <code>onCutCapture</code>. Use <code>onPasteCapture</code> to check a
        paste before it changes the cells, and <code>onKeyDownCapture</code> to
        cancel Enter while editing.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Read only">
              <Toggles
                name="readOnly"
                wrap
                value={readOnly}
                onChange={setReadOnly}
                options={[
                  ['no', 'No'],
                  ['labels', 'Labels and totals'],
                  ['yes', 'Yes'],
                ]}
              />
            </Control>
            <Control label="Formula bar">
              <Toggles
                name="formulaBar"
                value={formulaBar}
                onChange={setFormulaBar}
                options={[
                  ['yes', 'Show'],
                  ['no', 'Hide'],
                ]}
              />
            </Control>
            <Control label="Status bar">
              <Toggles
                name="statusBar"
                value={statusBar}
                onChange={setStatusBar}
                options={[
                  ['yes', 'Show'],
                  ['no', 'Hide'],
                ]}
              />
            </Control>
            <Control label="Numbers">
              <Toggles
                name="locale"
                value={locale}
                onChange={setLocale}
                options={[
                  ['en', 'English 1.5'],
                  ['nb', 'Norwegian 1,5'],
                ]}
              />
            </Control>
            <Control label="Row height">
              <Toggles
                name="rowHeight"
                value={rowHeight}
                onChange={setRowHeight}
                options={[
                  ['26', '26'],
                  ['32', '32'],
                  ['40', '40'],
                ]}
              />
            </Control>
          </>
        }
      >
        <Spreadsheet
          defaultValue={BUDGET}
          readOnly={
            readOnly === 'labels'
              ? (row, col) => row === 0 || col === 0 || col === 4 || row === 5
              : readOnly === 'yes'
          }
          formulaBar={formulaBar === 'yes'}
          statusBar={statusBar === 'yes'}
          rowHeight={Number(rowHeight)}
          locale={locale}
          columns={[{ width: 130 }]}
          style={{ height: 360 }}
        />
      </PlaygroundLayout>
    </>
  );
}

const ROWS = 100_000;
const REGIONS = ['North', 'South', 'East', 'West'];

function makeSales(): SpreadsheetData {
  const rows: SpreadsheetData[number][] = [
    ['Order', 'Region', 'Units', 'Price', 'Total', 'Running total'],
  ];
  // A fixed seed, so the numbers are the same each time.
  let seed = 42;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  for (let i = 1; i <= ROWS; i++) {
    const row = i + 1;
    rows.push([
      `#${10000 + i}`,
      REGIONS[i % 4],
      Math.floor(random() * 50) + 1,
      Math.round(random() * 20000) / 100,
      `=C${row}*D${row}`,
      i === 1 ? `=E${row}` : `=F${row - 1}+E${row}`,
    ]);
  }
  return rows;
}

/**
 * 100 000 rows and 600 000 cells, with a formula in every row. The last
 * column adds up the row above, so the last cell reads a chain of 100 000
 * formulas. Press Ctrl and Down to jump there. Select column E to see its
 * sum in the status bar.
 */
export function HundredThousandRows() {
  const [data] = useState(makeSales);
  return (
    <Spreadsheet
      defaultValue={data}
      columns={[90, 80, 70, 80, 100, 130].map((width, col) => ({
        width,
        // Two decimals for the money columns.
        format:
          col >= 3
            ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
            : undefined,
      }))}
      label="Sales"
      style={{ height: 480 }}
    />
  );
}

const ORDER: SpreadsheetData = [
  ['Coffee', 2, 49],
  ['Croissant', 3, 32],
  ['Juice', 1, 45],
];

/**
 * With `value` and `onChange` you hold the data. `createSpreadsheetEngine`
 * reads the values, with formulas computed, for use outside the sheet.
 * `columns` gives the columns titles, and `onColumnResize` keeps the widths
 * the user drags to.
 */
export function ControlledWithTotal() {
  const [data, setData] = useState<SpreadsheetData>(ORDER);
  const [columns, setColumns] = useState<SpreadsheetColumn[]>([
    { title: 'Product', width: 160 },
    { title: 'Units' },
    { title: 'Price', format: { style: 'currency', currency: 'NOK' } },
  ]);
  const total = useMemo(() => {
    const engine = createSpreadsheetEngine(data);
    let sum = 0;

    for (let row = 0; row < data.length; row++) {
      const units = engine.getValue(row, 1);
      const price = engine.getValue(row, 2);
      if (typeof units === 'number' && typeof price === 'number') {
        sum += units * price;
      }
    }
    return sum;
  }, [data]);

  return (
    <Stack spacing="m">
      <Stack horizontal spacing="m" alignItems="center" wrap>
        <Stat label="Order total" value={formatCurrency(total)} />
        <Button onClick={() => setData(ORDER)}>Reset</Button>
      </Stack>
      <Spreadsheet
        value={data}
        onChange={setData}
        columns={columns}
        onColumnResize={(col, width) =>
          setColumns((current) =>
            current.map((column, i) =>
              i === col ? { ...column, width } : column,
            ),
          )
        }
        rowCount={12}
        columnCount={3}
        label="Order"
        style={{ height: 300 }}
      />
    </Stack>
  );
}

const SHORTCUTS: SpreadsheetData = [
  ['Arrows', 'Move. With Shift: select.'],
  ['Ctrl + arrow', 'Jump to the edge of the data'],
  ['Home, End', 'First or last column. With Ctrl: first or last cell'],
  ['Page Up, Page Down', 'Move one screen'],
  ['Type', 'Replace the cell'],
  ['Enter, F2, double click', 'Edit the cell'],
  ['Enter, Tab', 'Save and move down or right'],
  ['Alt + Enter', 'A line break in the cell'],
  ['Escape', 'Cancel the edit'],
  ['Delete, Backspace', 'Clear the selected cells'],
  ['Ctrl + C, X, V', 'Copy, cut and paste, also with Excel'],
  ['Ctrl + Z, Ctrl + Y', 'Undo and redo when every changed cell is editable'],
  ['Ctrl + D', 'Fill down'],
  ['Ctrl + A', 'Select all'],
  ['Alt + Shift + Left, Right', 'Make the column narrower or wider'],
  ['Alt + Shift + 0', 'Give the column its first width back'],
  ['Click a cell after = or +', 'Add its address to the formula'],
  [],
  ['Functions', formulaFunctionNames.join(', ')],
];

/** The keys and functions, in a sheet that can not be changed. */
export function ShortcutsAndFunctions() {
  return (
    <Spreadsheet
      defaultValue={SHORTCUTS}
      readOnly
      formulaBar={false}
      columns={[
        { title: 'Keys', width: 220 },
        { title: 'What it does', width: 420 },
      ]}
      rowCount={SHORTCUTS.length}
      columnCount={2}
      label="Shortcuts"
      style={{ height: 'auto', maxHeight: 640 }}
    />
  );
}
