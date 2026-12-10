import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';

import { type SpreadsheetData } from './formula';
import { Spreadsheet, type SpreadsheetProps } from './Spreadsheet';

import { LocaleProvider } from '../LocaleProvider';
import { nbTexts } from '../texts';

const DATA: SpreadsheetData = [
  ['Item', 'Price', 'Units'],
  ['Coffee', 49, 2],
  ['Tea', 30, 3],
  ['Total', '=SUM(B2:B3)', '=SUM(C2:C3)'],
];

function setup(props: SpreadsheetProps = {}) {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const result = render(
    <Spreadsheet defaultValue={DATA} onChange={onChange} {...props} />,
  );
  const grid = screen.getByRole('grid');
  return { user, onChange, grid, ...result };
}

const cell = (row: number, col: number) => {
  const el = document.querySelector<HTMLElement>(
    `[data-row="${row}"] [data-col="${col}"]`,
  );
  if (!el) {
    throw new Error(`No cell at ${row}, ${col}`);
  }
  return el;
};
const text = (row: number, col: number) => cell(row, col).textContent;
const address = () =>
  (screen.getByRole('textbox', { name: 'Cell address' }) as HTMLInputElement)
    .value;
const formulaBar = () =>
  screen.getAllByRole('textbox', {
    name: 'Cell content',
  })[0] as HTMLInputElement;
const cellEditor = () => screen.getByRole('grid').querySelector('textarea');
// The hidden text that screen readers read when it changes.
const announcement = () => document.querySelector('[aria-live="polite"]')!;
const CLIP_TYPE_FOR_TEST = 'application/x-devmoods-spreadsheet';

// jsdom has no clipboard events with data, so they get a stand-in. A copy
// keeps everything it put on the clipboard in `copiedData`, for a paste.
type ClipboardContent = Record<string, string>;
let copiedData: ClipboardContent = {};
function clipboard(
  type: 'copy' | 'cut' | 'paste',
  content: string | ClipboardContent = '',
  target: Element = document.activeElement!,
) {
  const store: ClipboardContent =
    typeof content === 'string' ? { 'text/plain': content } : { ...content };
  const clipboardData = {
    setData: (format: string, value: string) => {
      store[format] = value;
    },
    getData: (format: string) => store[format] ?? '',
  };
  fireEvent[type](target, { clipboardData });
  if (type !== 'paste') {
    copiedData = store;
  }
  return store['text/plain'];
}

// jsdom does not keep scroll positions.
function scrollable(el: HTMLElement) {
  let top = 0;
  let left = 0;
  Object.defineProperty(el, 'scrollTop', {
    configurable: true,
    get: () => top,
    set: (value: number) => {
      top = value;
    },
  });
  Object.defineProperty(el, 'scrollLeft', {
    configurable: true,
    get: () => left,
    set: (value: number) => {
      left = value;
    },
  });
}

const lastData = (onChange: ReturnType<typeof vi.fn>) =>
  onChange.mock.lastCall?.[0] as SpreadsheetData;

describe('Spreadsheet', () => {
  it('renders grid with headers, computed values, data types, active cell name, and user props', async () => {
    const first = setup();
    expect(first.grid).toHaveAccessibleName('Spreadsheet');
    expect(first.grid).toHaveAttribute('aria-rowcount', '101');
    expect(first.grid).toHaveAttribute('aria-colcount', '27');
    expect(screen.getAllByRole('columnheader')[1]).toHaveTextContent('A');
    expect(screen.getAllByRole('rowheader')[0]).toHaveTextContent('1');
    expect(text(0, 0)).toBe('Item');
    expect(text(3, 1)).toBe('79');
    expect(cell(3, 1)).toHaveAttribute('data-type', 'number');
    expect(cell(0, 0)).not.toHaveAttribute('data-type');
    expect(cell(0, 0)).toHaveAttribute('aria-selected', 'true');
    expect(cell(0, 1)).toHaveAttribute('aria-selected', 'false');
    expect(first.grid).toHaveAttribute('aria-activedescendant', cell(0, 0).id);

    const active = () =>
      document.getElementById(
        first.grid.getAttribute('aria-activedescendant')!,
      );
    expect(active()).toHaveAccessibleName('Item A1');
    // Only the active cell, so the other cells are named by their text.
    expect(cell(0, 0)).toHaveAttribute('aria-label');
    expect(cell(0, 1)).not.toHaveAttribute('aria-label');
    await first.user.click(first.grid);
    await first.user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowRight}');
    expect(cell(0, 0)).not.toHaveAttribute('aria-label');
    // The value, not the formula.
    expect(active()).toHaveAccessibleName('79 B4');
    // An empty cell has a name too.
    await first.user.keyboard('{ArrowDown}');
    expect(active()).toHaveAccessibleName('B5');
    first.unmount();

    const typed = setup({ defaultValue: [[true, '=1/0']] });
    expect(cell(0, 0)).toHaveAttribute('data-type', 'boolean');
    expect(cell(0, 1)).toHaveAttribute('data-type', 'error');
    expect(text(0, 1)).toBe('#DIV/0!');
    typed.unmount();

    const ref = createRef<HTMLDivElement>();
    const withProps = setup({
      ref,
      className: 'mine',
      style: { height: 200 },
      label: 'Budget',
    });
    expect(ref.current).toHaveClass('mine');
    expect(ref.current).toHaveStyle({ height: '200px' });
    expect(
      ref.current?.style.getPropertyValue('--spreadsheet-row-height'),
    ).toBe('32px');
    expect(screen.getByRole('grid', { name: 'Budget' })).toBeInTheDocument();
    withProps.unmount();
  });

  it('handles empty data, minimum sizes, sparse rows, and optional bars', async () => {
    const empty = render(<Spreadsheet rowCount={0} columnCount={0} />);
    expect(screen.getByRole('grid')).toHaveAttribute('aria-rowcount', '2');
    expect(text(0, 0)).toBe('');
    empty.unmount();

    const noBars = setup({ formulaBar: false, statusBar: false });
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByText(/Count/)).not.toBeInTheDocument();
    noBars.unmount();

    const minSize = setup({
      rowHeight: 0,
      columnWidth: 0,
      columns: [{ width: -5 }],
    });
    expect(screen.getAllByRole('columnheader')[1]).toHaveStyle({
      width: '24px',
    });
    expect(screen.getAllByRole('row')[1]).toHaveStyle({ height: '16px' });
    minSize.unmount();

    // eslint-disable-next-line no-sparse-arrays
    const sparse = setup({ defaultValue: [[1, '', 2], , [3]] });
    await sparse.user.click(cell(0, 0));
    await sparse.user.keyboard(
      '{Shift>}{ArrowDown}{ArrowDown}{ArrowRight}{ArrowRight}{/Shift}',
    );
    expect(screen.getByText('Count: 3')).toBeVisible();
    await sparse.user.keyboard('{Delete}');
    expect(text(2, 0)).toBe('');
    expect(lastData(sparse.onChange)).toEqual([['', '', ''], [], ['']]);
    sparse.unmount();
  });

  it('uses locale texts and normalizes locale tags like de_DE', () => {
    const nb = render(
      <LocaleProvider locale="nb" texts={nbTexts}>
        <Spreadsheet />
      </LocaleProvider>,
    );
    expect(screen.getByRole('grid')).toHaveAccessibleName('Regneark');
    expect(screen.getByRole('textbox', { name: 'Celleadresse' })).toBeVisible();
    nb.unmount();

    const de = render(
      <Spreadsheet
        locale="de_DE"
        columns={[{ format: { style: 'currency', currency: 'EUR' } }]}
        defaultValue={[['1,5'], ['=A1*2']]}
      />,
    );
    expect(text(1, 0)).toMatch(/^3,00\s€$/);
    de.unmount();
  });

  it('reads, edits, copies, and re-evaluates numbers with comma decimals per locale', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const nb = render(
      <LocaleProvider locale="nb" texts={nbTexts}>
        <Spreadsheet
          defaultValue={[[1.5, '2,5', '=A1+B1']]}
          onChange={onChange}
        />
      </LocaleProvider>,
    );
    expect(text(0, 0)).toBe('1,5');
    expect(text(0, 1)).toBe('2,5');
    expect(text(0, 2)).toBe('4');
    expect(cell(0, 1)).toHaveAttribute('data-type', 'number');

    // The number from the data is edited with a comma.
    await user.click(cell(0, 0));
    await user.keyboard('{F2}');
    expect(cellEditor()).toHaveValue('1,5');
    await user.keyboard('{Escape}');
    expect(onChange).not.toHaveBeenCalled();

    await user.keyboard('1 000,25{Enter}');
    expect(text(0, 2)).toBe('1002,75');
    // Saved as a number, so the data means the same in any language.
    expect(lastData(onChange)[0]?.[0]).toBe(1000.25);
    // Codes and percents stay as typed.
    await user.keyboard('0150{Tab}+4790000000{Tab}12,5%{Enter}');
    expect(lastData(onChange)[1]).toEqual(['0150', '+4790000000', '12,5%']);
    expect(text(1, 0)).toBe('150');
    await user.click(cell(2, 0));
    clipboard('paste', '2,5\t0047\tabc');
    expect(lastData(onChange)[2]).toEqual([2.5, '0047', 'abc']);

    // The status bar and the clipboard use a comma too.
    await user.click(cell(0, 0));
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(screen.getByText('Sum: 1002,75')).toBeVisible();
    expect(clipboard('copy')).toBe('1000,25\t2,5');
    nb.unmount();

    const switching = render(
      <Spreadsheet locale="nb" defaultValue={[['1,5', '=A1*2']]} />,
    );
    expect(text(0, 1)).toBe('3');
    switching.rerender(
      <Spreadsheet locale="en" defaultValue={[['1,5', '=A1*2']]} />,
    );
    // In English, 1,5 is text.
    expect(text(0, 1)).toBe('#VALUE!');
    switching.unmount();
  });

  describe('rendering only what is on screen', () => {
    const DATA_100K: SpreadsheetData = Array.from(
      { length: 100_000 },
      (_, i) => [i + 1],
    );

    function size(el: HTMLElement, width: number, height: number) {
      Object.defineProperty(el, 'clientWidth', {
        configurable: true,
        value: width,
      });
      Object.defineProperty(el, 'clientHeight', {
        configurable: true,
        value: height,
      });
    }

    it('virtualizes rows and columns on grid scroll, skips redundant renders, and caps to window', () => {
      const scrolled = setup({ defaultValue: DATA_100K });
      scrollable(scrolled.grid);
      size(scrolled.grid, 500, 332);
      fireEvent.scroll(scrolled.grid);
      // The header, 9.4 rows in view and 6 more.
      expect(screen.getAllByRole('row')).toHaveLength(1 + 11 + 6);
      // 4.5 columns in view and 2 more.
      expect(
        document.querySelectorAll('[data-row="0"] [role=gridcell]'),
      ).toHaveLength(7);

      // A small scroll that shows the same rows does not re-render them.
      const firstCell = cell(1, 0);
      scrolled.grid.scrollTop = 4;
      fireEvent.scroll(scrolled.grid);
      expect(cell(1, 0)).toBe(firstCell);

      scrolled.grid.scrollTop = 32 * 50_000;
      scrolled.grid.scrollLeft = 1000;
      fireEvent.scroll(scrolled.grid);
      expect(text(50_000, -1)).toBe('50001');
      expect(document.querySelector('[data-row="0"]')).toBeNull();
      expect(
        document.querySelector('[data-row="50000"] [data-col="12"]'),
      ).not.toBeNull();
      expect(
        document.querySelector('[data-row="50000"] [data-col="5"]'),
      ).toBeNull();
      scrolled.unmount();

      // Renders the first rows when the window has no size yet.
      const zeroWin = setup({ defaultValue: DATA_100K });
      const innerH = vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(0);
      const innerW = vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(0);
      try {
        size(zeroWin.grid, 500, 332);
        fireEvent.scroll(zeroWin.grid);
        expect(screen.getAllByRole('row')).toHaveLength(1 + 11 + 6);
      } finally {
        innerH.mockRestore();
        innerW.mockRestore();
        zeroWin.unmount();
      }

      // Without CSS capping height, renders no more than the window can show.
      const uncapped = setup({ defaultValue: DATA_100K });
      size(uncapped.grid, 100_000, 3_200_000);
      fireEvent.scroll(uncapped.grid);
      // jsdom's window is 768 pixels tall: 23 rows and 6 more.
      expect(screen.getAllByRole('row').length).toBeLessThan(40);
      uncapped.unmount();
    });

    it('virtualizes on window scroll and follows grid ResizeObserver updates', () => {
      const pageScrolled = setup({ defaultValue: DATA_100K });
      // 3200 pixels tall, in a window of 768. The page is scrolled 2000
      // pixels down the grid.
      size(pageScrolled.grid, 500, 3200);
      const rect = vi
        .spyOn(pageScrolled.grid, 'getBoundingClientRect')
        .mockReturnValue({
          top: -2000,
          left: 0,
          width: 500,
          height: 3200,
        } as DOMRect);
      try {
        fireEvent.scroll(window);
        // Row 2000 / 32 = 62 is at the top of the window.
        expect(document.querySelector('[data-row="70"]')).not.toBeNull();
        expect(document.querySelector('[data-row="10"]')).toBeNull();
        // The grid's own scroll is handled by the grid.
        fireEvent.scroll(pageScrolled.grid);
        expect(document.querySelector('[data-row="70"]')).not.toBeNull();
      } finally {
        pageScrolled.unmount();
        rect.mockRestore();
      }

      const original = globalThis.ResizeObserver;
      const observe = vi.fn();
      let callback: ResizeObserverCallback = () => {};
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(cb: ResizeObserverCallback) {
            callback = cb;
          }
          observe = observe;
          disconnect = vi.fn();
        },
      );
      try {
        const resized = setup({ defaultValue: DATA_100K });
        expect(observe).toHaveBeenCalledWith(resized.grid);
        size(resized.grid, 500, 172);
        act(() => callback([], {} as ResizeObserver));
        expect(screen.getAllByRole('row')).toHaveLength(1 + 6 + 6);
        resized.unmount();
      } finally {
        vi.stubGlobal('ResizeObserver', original);
      }
    });
  });

  describe('selection', () => {
    it('selects cells and ranges by click, shift-click, drag, and touch tap', async () => {
      const clicked = setup();
      await clicked.user.click(cell(1, 1));
      expect(clicked.grid).toHaveFocus();
      expect(address()).toBe('B2');
      expect(formulaBar()).toHaveValue('49');

      await clicked.user.keyboard('{Shift>}');
      await clicked.user.click(cell(2, 2));
      await clicked.user.keyboard('{/Shift}');
      expect(address()).toBe('B2:C3');
      expect(cell(2, 2)).toHaveAttribute('aria-selected', 'true');
      expect(cell(2, 0)).toHaveAttribute('aria-selected', 'false');
      expect(screen.getAllByRole('rowheader')[1]).toHaveAttribute(
        'data-selected',
        'true',
      );
      // The active cell stays where the selection started.
      expect(formulaBar()).toHaveValue('49');

      // Ignores right-click and clicks outside cells.
      fireEvent.pointerDown(cell(0, 0), { pointerType: 'mouse', button: 2 });
      fireEvent.pointerDown(clicked.grid, { pointerType: 'mouse', button: 0 });
      expect(address()).toBe('B2:C3');

      // Dragging hides the fill handle and selects from the clicked cell.
      fireEvent.pointerDown(cell(0, 0), { pointerType: 'mouse', button: 0 });
      expect(screen.queryByTestId('spreadsheet-fill-handle')).toBeNull();
      fireEvent.pointerMove(cell(1, 1), { pointerType: 'mouse' });
      fireEvent.pointerMove(cell(1, 1), { pointerType: 'mouse' });
      fireEvent.pointerMove(cell(2, 2), { pointerType: 'mouse' });
      // Outside the cells does nothing.
      fireEvent.pointerMove(document.body, { pointerType: 'mouse' });
      fireEvent.pointerMove(document, { pointerType: 'mouse' });
      fireEvent.pointerUp(cell(2, 2), { pointerType: 'mouse' });
      expect(screen.getByTestId('spreadsheet-fill-handle')).toBeVisible();
      expect(address()).toBe('A1:C3');
      // After the drag, moving does nothing.
      fireEvent.pointerMove(cell(3, 3), { pointerType: 'mouse' });
      expect(address()).toBe('A1:C3');

      // Drags from the clicked cell, not the previously active one.
      fireEvent.pointerDown(cell(2, 2), { pointerType: 'mouse', button: 0 });
      fireEvent.pointerMove(cell(3, 3), { pointerType: 'mouse' });
      fireEvent.pointerUp(document.body);
      expect(address()).toBe('C3:D4');
      clicked.unmount();

      // Selects with a tap on touch screens.
      const touch = setup();
      fireEvent.pointerDown(cell(1, 1), { pointerType: 'touch', button: 0 });
      expect(address()).toBe('A1');
      fireEvent.click(cell(1, 1));
      expect(address()).toBe('B2');
      fireEvent.pointerDown(screen.getAllByRole('columnheader')[3], {
        pointerType: 'touch',
        button: 0,
      });
      fireEvent.click(screen.getAllByRole('columnheader')[3]);
      expect(address()).toBe('C1:C100');
      // A click on the grid itself does nothing.
      fireEvent.click(screen.getByRole('grid'));
      expect(address()).toBe('C1:C100');
      touch.unmount();
    });

    it('selects columns, rows, and all from headers and clamps when sheet shrinks', () => {
      const headers = setup({ rowCount: 10, columnCount: 5 });
      const columnB = screen.getAllByRole('columnheader')[2];
      fireEvent.pointerDown(columnB, { pointerType: 'mouse', button: 0 });
      expect(address()).toBe('B1:B10');
      expect(columnB).toHaveAttribute('data-selected', 'true');
      fireEvent.pointerMove(screen.getAllByRole('columnheader')[4], {
        pointerType: 'mouse',
      });
      // A row header does not change a column selection.
      fireEvent.pointerMove(screen.getAllByRole('rowheader')[1], {
        pointerType: 'mouse',
      });
      fireEvent.pointerUp(document.body);
      expect(address()).toBe('B1:D10');

      fireEvent.pointerDown(screen.getAllByRole('columnheader')[1], {
        pointerType: 'mouse',
        button: 0,
        shiftKey: true,
      });
      fireEvent.pointerUp(document.body);
      expect(address()).toBe('A1:B10');

      const row3 = screen.getAllByRole('rowheader')[2];
      fireEvent.pointerDown(row3, { pointerType: 'mouse', button: 0 });
      fireEvent.pointerMove(screen.getAllByRole('rowheader')[3], {
        pointerType: 'mouse',
      });
      fireEvent.pointerMove(screen.getAllByRole('columnheader')[1], {
        pointerType: 'mouse',
      });
      fireEvent.pointerUp(document.body);
      expect(address()).toBe('A3:E4');

      fireEvent.pointerDown(screen.getAllByRole('rowheader')[5], {
        pointerType: 'mouse',
        button: 0,
        shiftKey: true,
      });
      fireEvent.pointerUp(document.body);
      expect(address()).toBe('A3:E6');

      fireEvent.pointerDown(
        screen.getByRole('columnheader', { name: 'Select all' }),
        { pointerType: 'mouse', button: 0 },
      );
      fireEvent.pointerUp(document.body);
      expect(address()).toBe('A1:E10');
      headers.unmount();

      function Sheet({ rows }: { rows: number }) {
        return <Spreadsheet rowCount={rows} columnCount={3} />;
      }
      const shrinking = render(<Sheet rows={10} />);
      fireEvent.pointerDown(cell(8, 2), { pointerType: 'mouse', button: 0 });
      fireEvent.pointerUp(document.body);
      shrinking.rerender(<Sheet rows={5} />);
      expect(address()).toBe('C5');
      shrinking.unmount();
    });

    it('navigates and scrolls active cell into view with keyboard and Ctrl+arrows', async () => {
      const nav = setup({ rowCount: 30, columnCount: 5 });
      await nav.user.click(cell(0, 0));
      await nav.user.keyboard('{ArrowDown}{ArrowRight}');
      expect(address()).toBe('B2');
      await nav.user.keyboard('{ArrowUp}{ArrowLeft}{ArrowLeft}{ArrowUp}');
      expect(address()).toBe('A1');
      await nav.user.keyboard('{Shift>}{ArrowDown}{ArrowRight}{/Shift}');
      expect(address()).toBe('A1:B2');
      await nav.user.keyboard('{Escape}');
      expect(address()).toBe('A1');
      await nav.user.keyboard('{Escape}');
      expect(address()).toBe('A1');
      await nav.user.keyboard('{End}');
      expect(address()).toBe('E1');
      await nav.user.keyboard('{Home}');
      expect(address()).toBe('A1');
      await nav.user.keyboard('{Shift>}{End}{/Shift}');
      expect(address()).toBe('A1:E1');
      await nav.user.keyboard('{Shift>}{Home}{/Shift}');
      expect(address()).toBe('A1');
      await nav.user.keyboard('{Control>}{End}{/Control}');
      expect(address()).toBe('C4');
      await nav.user.keyboard('{Control>}{Home}{/Control}');
      expect(address()).toBe('A1');
      // jsdom has no layout, so the grid is 600 pixels tall: 17 rows.
      await nav.user.keyboard('{PageDown}');
      expect(address()).toBe('A18');
      await nav.user.keyboard('{PageUp}{PageUp}');
      expect(address()).toBe('A1');
      await nav.user.keyboard('{Control>}a{/Control}');
      expect(address()).toBe('A1:E30');
      nav.unmount();

      // Jumps to the edge of the data with Ctrl and an arrow.
      const jump = setup({
        defaultValue: [[1], [2], [3], [], [], [6]],
        rowCount: 10,
        columnCount: 3,
      });
      await jump.user.click(cell(0, 0));
      await jump.user.keyboard('{Control>}{ArrowDown}{/Control}');
      expect(address()).toBe('A3');
      await jump.user.keyboard('{Control>}{ArrowDown}{/Control}');
      expect(address()).toBe('A6');
      await jump.user.keyboard('{Control>}{ArrowDown}{/Control}');
      expect(address()).toBe('A10');
      await jump.user.keyboard('{Control>}{ArrowDown}{/Control}');
      expect(address()).toBe('A10');
      await jump.user.keyboard('{Control>}{ArrowUp}{/Control}');
      expect(address()).toBe('A6');
      await jump.user.keyboard('{Control>}{Shift>}{ArrowUp}{/Shift}{/Control}');
      expect(address()).toBe('A3:A6');
      await jump.user.keyboard('{Control>}{ArrowRight}{/Control}');
      expect(address()).toBe('C6');
      jump.unmount();

      // Selects all without scrolling, so the active cell stays.
      const selectAll = setup({ defaultValue: [], rowCount: 100 });
      scrollable(selectAll.grid);
      Object.defineProperty(selectAll.grid, 'clientHeight', { value: 332 });
      await selectAll.user.click(cell(2, 0));
      await selectAll.user.keyboard('{Control>}a{/Control}');
      expect(address()).toBe('A1:Z100');
      expect(selectAll.grid.scrollTop).toBe(0);
      expect(selectAll.grid).toHaveAttribute(
        'aria-activedescendant',
        cell(0, 0).id,
      );
      expect(
        screen.getByRole('columnheader', { name: 'Select all' }),
      ).toHaveTextContent('Select all');
      selectAll.unmount();

      // Scrolls the active cell into view.
      const scrollView = setup({
        defaultValue: [],
        rowCount: 100,
        columnCount: 40,
      });
      scrollable(scrollView.grid);
      Object.defineProperty(scrollView.grid, 'clientHeight', { value: 332 });
      Object.defineProperty(scrollView.grid, 'clientWidth', { value: 548 });
      await scrollView.user.click(cell(0, 0));
      await scrollView.user.keyboard('{Control>}{ArrowDown}{/Control}');
      // Row 100 ends at 3200 pixels. 300 pixels show below the header.
      expect(scrollView.grid.scrollTop).toBe(3200 - 300);
      await scrollView.user.keyboard('{Control>}{ArrowUp}{/Control}');
      expect(scrollView.grid.scrollTop).toBe(0);
      await scrollView.user.keyboard('{Control>}{ArrowRight}{/Control}');
      expect(scrollView.grid.scrollLeft).toBe(4000 - 500);
      await scrollView.user.keyboard('{Control>}{ArrowLeft}{/Control}');
      expect(scrollView.grid.scrollLeft).toBe(0);
      scrollView.unmount();
    });

    it('announces selected ranges to screen readers in default and custom locales', async () => {
      const en = setup();
      const status = announcement();
      // Nothing for one cell: the active cell is read by itself.
      expect(status).toBeEmptyDOMElement();
      await en.user.click(en.grid);
      await en.user.keyboard('{Shift>}{ArrowDown}{ArrowRight}{/Shift}');
      expect(status).toHaveTextContent('A1:B2 selected');
      await en.user.keyboard('{Shift>}{ArrowUp}{/Shift}');
      expect(status).toHaveTextContent('A1:B1 selected');
      await en.user.keyboard('{ArrowDown}');
      expect(status).toBeEmptyDOMElement();
      en.unmount();

      const user = userEvent.setup();
      const nb = render(
        <LocaleProvider locale="nb" texts={nbTexts}>
          <Spreadsheet statusBar={false} />
        </LocaleProvider>,
      );
      await user.click(screen.getByRole('grid'));
      await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
      expect(announcement()).toHaveTextContent('A1:B1 merket');
      nb.unmount();
    });
  });

  describe('editing', () => {
    it('names and positions the cell editor inside a grid row and cell across locales', async () => {
      const en = setup();
      await en.user.click(cell(1, 1));
      await en.user.keyboard('{Enter}');
      expect(cellEditor()).toHaveAccessibleName('Edit B2');
      expect(cellEditor()).toHaveFocus();
      // The formula bar is not in the cell, and keeps its name.
      expect(formulaBar()).toHaveAccessibleName('Cell content');

      const editorCell = cellEditor()!.parentElement!;
      expect(editorCell).toHaveAttribute('role', 'gridcell');
      expect(editorCell).toHaveAttribute(
        'aria-colindex',
        cell(1, 1).getAttribute('aria-colindex'),
      );
      const editorRow = editorCell.parentElement!;
      expect(editorRow).toHaveAttribute('role', 'row');
      expect(editorRow).toHaveAttribute(
        'aria-rowindex',
        cell(1, 1).parentElement!.getAttribute('aria-rowindex'),
      );
      // A grid may only have rows in it, next to what is hidden from
      // screen readers.
      for (const child of screen.getByRole('rowgroup').children) {
        expect(
          child.getAttribute('role') === 'row' ||
            child.getAttribute('aria-hidden') === 'true',
        ).toBe(true);
      }
      en.unmount();

      const user = userEvent.setup();
      const nb = render(
        <LocaleProvider locale="nb" texts={nbTexts}>
          <Spreadsheet />
        </LocaleProvider>,
      );
      await user.click(cell(2, 0));
      await user.keyboard('{F2}');
      expect(cellEditor()).toHaveAccessibleName('Rediger A3');
      nb.unmount();
    });

    it('replaces on typing, commits with Enter/Tab/arrows/blur/click, and cancels with Escape', async () => {
      const main = setup();
      await main.user.click(cell(1, 1));
      await main.user.keyboard('5');
      expect(cellEditor()).toHaveFocus();
      expect(cellEditor()).toHaveValue('5');
      expect(formulaBar()).toHaveValue('5');
      expect(main.grid).not.toHaveAttribute('aria-activedescendant');
      await main.user.keyboard('5{Enter}');
      expect(cellEditor()).toBeNull();
      expect(main.grid).toHaveFocus();
      expect(text(1, 1)).toBe('55');
      expect(text(3, 1)).toBe('85');
      expect(address()).toBe('B3');
      expect(lastData(main.onChange)[1]).toEqual(['Coffee', 55, 2]);

      // Cancels with Escape without calling onChange.
      main.onChange.mockClear();
      await main.user.click(cell(1, 1));
      await main.user.keyboard('123{Escape}');
      expect(cellEditor()).toBeNull();
      expect(main.grid).toHaveFocus();
      expect(text(1, 1)).toBe('55');
      expect(main.onChange).not.toHaveBeenCalled();

      // Does not change data when the text is the same.
      await main.user.keyboard('{Enter}{Enter}');
      expect(main.onChange).not.toHaveBeenCalled();
      expect(address()).toBe('B3');

      // Moves with Tab, Shift+Tab, and Shift+Enter.
      await main.user.click(cell(1, 1));
      await main.user.keyboard('1{Tab}');
      expect(address()).toBe('C2');
      await main.user.keyboard('2{Shift>}{Tab}{/Shift}');
      expect(address()).toBe('B2');
      await main.user.keyboard('3{Shift>}{Enter}{/Shift}');
      expect(address()).toBe('B1');
      expect(text(1, 1)).toBe('3');
      expect(text(1, 2)).toBe('2');

      // Saves and moves with arrows after typing.
      await main.user.click(cell(1, 1));
      await main.user.keyboard('7{ArrowRight}');
      expect(text(1, 1)).toBe('7');
      expect(address()).toBe('C2');
      await main.user.keyboard('8{ArrowDown}9{ArrowLeft}1{ArrowUp}');
      expect(address()).toBe('B2');
      expect(text(2, 2)).toBe('9');

      // Saves when the user clicks another cell.
      await main.user.click(cell(1, 1));
      await main.user.keyboard('42');
      await main.user.click(cell(2, 2));
      expect(text(1, 1)).toBe('42');
      expect(address()).toBe('C3');
      main.unmount();

      // Saves when the editor loses focus to an external control.
      const user = userEvent.setup();
      const onBlurChange = vi.fn();
      const external = render(
        <>
          <Spreadsheet defaultValue={DATA} onChange={onBlurChange} />
          <button type="button">Elsewhere</button>
        </>,
      );
      await user.click(cell(1, 1));
      await user.keyboard('42');
      await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
      expect(text(1, 1)).toBe('42');
      expect(onBlurChange).toHaveBeenCalledTimes(1);
      external.unmount();

      // Saves when clicking the page and the formula bar is hidden.
      const noBar = setup({ formulaBar: false });
      await noBar.user.click(cell(1, 1));
      await noBar.user.keyboard('42');
      await noBar.user.click(document.body);
      expect(cellEditor()).toBeNull();
      expect(noBar.onChange).toHaveBeenCalledTimes(1);
      expect(text(1, 1)).toBe('42');
      noBar.unmount();
    });

    it('edits inline text with Enter/F2/double-click/touch and ignores headers or non-typing keys', async () => {
      const { user, grid } = setup();
      await user.click(cell(0, 0));
      await user.keyboard('{Enter}');
      expect(cellEditor()).toHaveValue('Item');
      await user.keyboard('{ArrowLeft}{ArrowLeft}x{Enter}');
      expect(text(0, 0)).toBe('Itxem');

      await user.keyboard('{ArrowUp}{F2}{ArrowRight}y{Escape}');
      expect(text(0, 0)).toBe('Itxem');

      await user.dblClick(cell(1, 0));
      expect(cellEditor()).toHaveValue('Coffee');
      await user.keyboard('{ArrowLeft}!{Enter}');
      expect(text(1, 0)).toBe('Coffe!e');

      // Does not edit after a double click on a header.
      await user.dblClick(screen.getAllByRole('columnheader')[1]);
      expect(cellEditor()).toBeNull();

      // Ignores Meta keys and IME composition, allows AltGr (Ctrl+Alt).
      await user.click(cell(0, 0));
      await user.keyboard('{Meta>}k{/Meta}');
      expect(cellEditor()).toBeNull();
      await user.keyboard('{Control>}{Alt>}k{/Alt}{/Control}');
      expect(cellEditor()).toHaveValue('k');
      fireEvent.keyDown(cellEditor()!, { key: 'Enter', isComposing: true });
      expect(cellEditor()).toHaveValue('k');
      await user.keyboard('{Escape}');
      fireEvent.keyDown(grid, { key: 'Unidentified' });
      expect(cellEditor()).toBeNull();

      // Edits a cell with a tap on the active cell, ignoring taps in editor.
      fireEvent.pointerDown(cell(0, 0), { pointerType: 'touch', button: 0 });
      fireEvent.click(cell(0, 0));
      expect(cellEditor()).toHaveFocus();
      expect(cellEditor()).toHaveValue('Itxem');
      fireEvent.pointerDown(cellEditor()!, { pointerType: 'touch', button: 0 });
      fireEvent.click(cellEditor()!);
      expect(cellEditor()).toHaveFocus();
    });

    it('builds formulas by clicking cells, syncs with formula bar, and handles Tab/drag/external reload', async () => {
      const main = setup();
      // Adds clicked cell addresses to a formula.
      await main.user.click(cell(1, 3));
      await main.user.keyboard('=');
      await main.user.click(cell(1, 1));
      expect(cellEditor()).toHaveValue('=B2');
      expect(cellEditor()).toHaveFocus();
      await main.user.keyboard(' * ');
      await main.user.click(cell(1, 2));
      expect(cellEditor()).toHaveValue('=B2 * C2');
      await main.user.keyboard('{Enter}');
      expect(text(1, 3)).toBe('98');

      // Keeps an active edit going between cell editor and formula bar.
      await main.user.click(cell(1, 1));
      await main.user.keyboard('1');
      await main.user.click(formulaBar());
      expect(formulaBar()).toHaveFocus();
      await main.user.keyboard('2');
      expect(cellEditor()).toHaveValue('12');
      await main.user.click(cellEditor()!);
      await main.user.keyboard('3{Enter}');
      expect(text(1, 1)).toBe('123');

      // Edits directly in the formula bar (Enter, Escape, click cell).
      await main.user.click(cell(3, 1));
      expect(formulaBar()).toHaveValue('=SUM(B2:B3)');
      await main.user.click(formulaBar());
      expect(formulaBar()).toHaveFocus();
      await main.user.keyboard('{End}{ArrowLeft}{Backspace}2{Enter}');
      expect(main.grid).toHaveFocus();
      expect(text(3, 1)).toBe('123');
      expect(address()).toBe('B5');

      await main.user.click(cell(3, 1));
      await main.user.click(formulaBar());
      await main.user.clear(formulaBar());
      await main.user.keyboard('=1+1{Escape}');
      expect(main.grid).toHaveFocus();
      expect(text(3, 1)).toBe('123');

      await main.user.click(formulaBar());
      await main.user.clear(formulaBar());
      await main.user.keyboard('5');
      await main.user.click(cell(0, 0));
      expect(text(3, 1)).toBe('5');

      // Selects a range by dragging from a cell while an edit is open.
      main.onChange.mockClear();
      await main.user.click(cell(0, 0));
      await main.user.keyboard('changed');
      fireEvent.pointerDown(cell(1, 1), { pointerType: 'mouse', button: 0 });
      expect(main.onChange).toHaveBeenCalledTimes(1);
      fireEvent.pointerMove(cell(2, 2), { pointerType: 'mouse' });
      fireEvent.pointerUp(document.body);
      expect(address()).toBe('B2:C3');
      expect(text(0, 0)).toBe('changed');
      main.unmount();

      // Lets Tab and Shift+Tab move through the page from the formula bar.
      const user = userEvent.setup();
      const tabbing = render(
        <>
          <button type="button">Before</button>
          <Spreadsheet defaultValue={DATA} />
          <button type="button">After</button>
        </>,
      );
      const tabGrid = screen.getByRole('grid');
      const nameBox = screen.getByRole('textbox', { name: 'Cell address' });
      await user.click(screen.getByRole('button', { name: 'Before' }));
      await user.tab();
      expect(nameBox).toHaveFocus();
      await user.tab();
      expect(formulaBar()).toHaveFocus();
      await user.keyboard('{Control>}{End}{/Control}!');
      await user.tab();
      expect(tabGrid).toHaveFocus();
      expect(text(0, 0)).toBe('Item!');
      await user.tab();
      expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
      await user.tab({ shift: true });
      expect(tabGrid).toHaveFocus();
      await user.tab({ shift: true });
      expect(formulaBar()).toHaveFocus();
      await user.tab({ shift: true });
      expect(nameBox).toHaveFocus();
      await user.tab({ shift: true });
      expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus();
      tabbing.unmount();

      // Takes typing in the formula bar after the parent gives another file.
      const onReloadChange = vi.fn();
      const reloaded = render(
        <Spreadsheet value={[['a']]} onChange={onReloadChange} />,
      );
      await user.click(cell(0, 0));
      await user.click(formulaBar());
      await user.keyboard('{Control>}{End}{/Control}-draft');
      reloaded.rerender(
        <Spreadsheet value={[['other']]} onChange={onReloadChange} />,
      );
      expect(formulaBar()).toHaveFocus();
      expect(formulaBar()).toHaveValue('other');
      await user.keyboard('{Control>}{End}{/Control}!{Enter}');
      expect(onReloadChange).toHaveBeenCalledTimes(1);
      expect(lastData(onReloadChange)).toEqual([['other!']]);
      reloaded.unmount();
    });

    it('can not edit when read only', async () => {
      const { user, onChange } = setup({ readOnly: true });
      expect(screen.getByRole('grid')).toHaveAttribute('aria-readonly', 'true');
      await user.click(cell(1, 1));
      await user.keyboard('5{Enter}{F2}{Delete}{Control>}dz{/Control}');
      await user.dblClick(cell(1, 1));
      expect(cellEditor()).toBeNull();
      await user.click(formulaBar());
      expect(formulaBar()).toHaveAttribute('readonly');
      await user.keyboard('9');
      fireEvent.change(formulaBar(), { target: { value: '9' } });
      expect(formulaBar()).toHaveValue('49');
      fireEvent.pointerDown(cell(1, 1), { pointerType: 'touch', button: 0 });
      fireEvent.click(cell(1, 1));
      expect(cellEditor()).toBeNull();
      expect(screen.queryByTestId('spreadsheet-fill-handle')).toBeNull();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('preserves line breaks in cell and formula bar, resizes editors, and adds breaks with Alt+Enter', async () => {
      const cellEdit = setup({ defaultValue: [] });
      await cellEdit.user.click(cell(0, 0));
      clipboard('paste', '"one\ntwo"');
      await cellEdit.user.keyboard('{F2}!{Enter}');
      expect(lastData(cellEdit.onChange)[0]).toEqual(['one\ntwo!']);
      // Adds a line break with Alt+Enter.
      await cellEdit.user.click(cell(1, 0));
      await cellEdit.user.keyboard('a{Alt>}{Enter}{/Alt}b{Enter}');
      expect(lastData(cellEdit.onChange)[1]).toEqual(['a\nb']);
      cellEdit.unmount();

      const barEdit = setup({ defaultValue: [['one\ntwo']] });
      await barEdit.user.click(cell(0, 0));
      await barEdit.user.click(formulaBar());
      await barEdit.user.keyboard('{Control>}{End}{/Control}!{Enter}');
      expect(lastData(barEdit.onChange)[0]).toEqual(['one\ntwo!']);
      barEdit.unmount();

      const tall = setup({ defaultValue: [['one\ntwo\nthree']] });
      await tall.user.click(cell(0, 0));
      expect(formulaBar()).toHaveAttribute('rows', '3');
      await tall.user.keyboard('{F2}');
      // Three lines of 28 pixels and the border.
      expect(cellEditor()).toHaveStyle({ height: '88px' });
      await tall.user.keyboard('{Escape}');
      await tall.user.click(cell(1, 0));
      expect(formulaBar()).toHaveAttribute('rows', '1');
      tall.unmount();
    });
  });

  describe('locked cells', () => {
    // Labels in column A and the totals in row 4.
    const locked = (row: number, col: number) => col === 0 || row === 3;

    it('marks locked cells, announces read-only edits, and ends an edit when a cell becomes locked', async () => {
      const { user, grid, onChange, unmount } = setup({ readOnly: locked });
      expect(grid).not.toHaveAttribute('aria-readonly');
      expect(cell(1, 0)).toHaveAttribute('aria-readonly', 'true');
      expect(cell(1, 0)).toHaveAttribute('data-readonly');
      expect(cell(1, 1)).not.toHaveAttribute('aria-readonly');
      await user.click(cell(1, 0));
      await user.keyboard('x');
      expect(cellEditor()).toBeNull();
      expect(announcement()).toHaveTextContent('A2 is read only');
      await user.keyboard('{F2}');
      await user.dblClick(cell(1, 0));
      expect(cellEditor()).toBeNull();
      expect(formulaBar()).toHaveAttribute('readonly');
      fireEvent.change(formulaBar(), { target: { value: '9' } });
      expect(formulaBar()).toHaveValue('Coffee');
      fireEvent.pointerDown(cell(1, 0), { pointerType: 'touch', button: 0 });
      fireEvent.click(cell(1, 0));
      expect(cellEditor()).toBeNull();
      // A new selection ends the note.
      await user.click(cell(1, 1));
      expect(announcement()).toHaveTextContent('');
      expect(formulaBar()).not.toHaveAttribute('readonly');
      await user.keyboard('5{Enter}');
      expect(text(3, 1)).toBe('35');
      expect(onChange).toHaveBeenCalledTimes(1);
      unmount();

      const dynamic = setup();
      await dynamic.user.click(cell(1, 1));
      await dynamic.user.keyboard('{F2}');
      expect(cellEditor()).not.toBeNull();
      // A new function with the same rule keeps the edit going.
      dynamic.rerender(
        <Spreadsheet defaultValue={DATA} readOnly={(row) => row > 5} />,
      );
      expect(cellEditor()).not.toBeNull();
      dynamic.rerender(<Spreadsheet defaultValue={DATA} readOnly={locked} />);
      dynamic.rerender(
        <Spreadsheet defaultValue={DATA} readOnly={(row) => row === 1} />,
      );
      expect(cellEditor()).toBeNull();
      dynamic.unmount();
    });

    it('skips locked cells in a paste, a delete, a cut and a fill', async () => {
      const { user } = setup({ readOnly: locked });
      await user.click(cell(1, 0));
      clipboard('paste', 'a\tb\nc\td\ne\tf');
      expect([text(1, 0), text(2, 0), text(3, 0)]).toEqual([
        'Coffee',
        'Tea',
        'Total',
      ]);
      expect([text(1, 1), text(2, 1), text(3, 1)]).toEqual(['b', 'd', '0']);
      await user.keyboard('{Delete}');
      expect(text(1, 0)).toBe('Coffee');
      expect(text(1, 1)).toBe('');
      await user.keyboard('{Control>}z{/Control}');
      expect(text(1, 1)).toBe('b');
      clipboard('cut');
      expect(text(1, 0)).toBe('Coffee');
      expect(text(2, 1)).toBe('');
      await user.click(cell(0, 2));
      await user.keyboard('{Shift>}{ArrowDown}{ArrowDown}{ArrowDown}{/Shift}');
      await user.keyboard('{Control>}d{/Control}');
      expect([text(1, 2), text(2, 2), text(3, 2)]).toEqual([
        'Units',
        'Units',
        '0',
      ]);
      await user.click(cell(4, 1));
      fireEvent.pointerDown(screen.getByTestId('spreadsheet-fill-handle'), {
        pointerType: 'mouse',
        button: 0,
      });
      fireEvent.pointerMove(cell(4, 0), { pointerType: 'mouse' });
      fireEvent.pointerUp(document.body);
      expect(text(4, 0)).toBe('');
    });
  });

  describe('changes to the selection', () => {
    it('clears selected cells and supports undo/redo with 100-entry history limit', async () => {
      const clear = setup();
      await clear.user.click(cell(1, 1));
      await clear.user.keyboard(
        '{Shift>}{ArrowDown}{ArrowRight}{/Shift}{Delete}',
      );
      expect(text(1, 1)).toBe('');
      expect(text(2, 2)).toBe('');
      expect(text(3, 1)).toBe('0');
      expect(lastData(clear.onChange)[1]).toEqual(['Coffee', '', '']);
      await clear.user.click(cell(0, 0));
      await clear.user.keyboard('{Backspace}');
      expect(text(0, 0)).toBe('');
      clear.unmount();

      const undoRedo = setup();
      await undoRedo.user.click(cell(1, 1));
      await undoRedo.user.keyboard('1{Enter}2{Enter}');
      expect(text(1, 1)).toBe('1');
      expect(text(2, 1)).toBe('2');
      await undoRedo.user.keyboard('{Control>}z{/Control}');
      expect(text(2, 1)).toBe('30');
      expect(address()).toBe('B3');
      await undoRedo.user.keyboard('{Control>}z{/Control}');
      expect(text(1, 1)).toBe('49');
      expect(address()).toBe('B2');
      await undoRedo.user.keyboard('{Control>}z{/Control}');
      expect(text(1, 1)).toBe('49');
      await undoRedo.user.keyboard('{Control>}y{/Control}');
      expect(text(1, 1)).toBe('1');
      await undoRedo.user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
      expect(text(2, 1)).toBe('2');
      await undoRedo.user.keyboard('{Control>}y{/Control}');
      expect(text(2, 1)).toBe('2');

      // Starts a new redo list after a change.
      await undoRedo.user.click(cell(1, 1));
      await undoRedo.user.keyboard('8{ArrowUp}{Control>}z{/Control}9{ArrowUp}');
      await undoRedo.user.keyboard('{Control>}y{/Control}');
      expect(text(1, 1)).toBe('9');
      undoRedo.unmount();

      // Keeps the last 100 changes (fireEvent, since 300 keys with userEvent are slow).
      const capped = setup({
        defaultValue: [[0]],
        rowCount: 1,
        columnCount: 1,
      });
      for (let i = 1; i <= 102; i++) {
        fireEvent.keyDown(capped.grid, { key: String(i % 10) });
        fireEvent.keyDown(cellEditor()!, { key: 'ArrowUp' });
      }
      expect(text(0, 0)).toBe('2');
      for (let i = 0; i < 110; i++) {
        fireEvent.keyDown(capped.grid, { key: 'z', ctrlKey: true });
      }
      // The first two changes are gone, so the value after them is left.
      expect(text(0, 0)).toBe('2');
      fireEvent.keyDown(capped.grid, { key: 'y', ctrlKey: true });
      expect(text(0, 0)).toBe('3');
      capped.unmount();
    });

    it('fills down with Ctrl+D and drags the fill handle in all directions', async () => {
      const ctrlD = setup({
        defaultValue: [
          [1, '=A1*2'],
          [2, ''],
          [3, ''],
        ],
      });
      await ctrlD.user.click(cell(0, 1));
      await ctrlD.user.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}');
      await ctrlD.user.keyboard('{Control>}d{/Control}');
      expect(text(1, 1)).toBe('4');
      expect(text(2, 1)).toBe('6');

      // One cell fills from the cell above.
      await ctrlD.user.click(cell(3, 1));
      await ctrlD.user.keyboard('{Control>}d{/Control}');
      expect(text(3, 1)).toBe('0');
      await ctrlD.user.click(cell(3, 1));
      await ctrlD.user.keyboard('{F2}');
      expect(cellEditor()).toHaveValue('=A4*2');
      await ctrlD.user.keyboard('{Escape}');

      // The first row has nothing above.
      await ctrlD.user.click(cell(0, 0));
      await ctrlD.user.keyboard('{Control>}d{/Control}');
      expect(text(0, 0)).toBe('1');
      ctrlD.unmount();

      // Fills down by dragging the fill handle.
      const handleDown = setup({
        defaultValue: [
          [1, '=A1*2'],
          [2, ''],
          [3, ''],
          [4, ''],
        ],
      });
      fireEvent.pointerDown(cell(0, 1), { pointerType: 'mouse', button: 0 });
      fireEvent.pointerUp(document.body);
      const handle = screen.getByTestId('spreadsheet-fill-handle');
      fireEvent.pointerDown(handle, { pointerType: 'mouse', button: 0 });
      fireEvent.pointerMove(cell(0, 1), { pointerType: 'mouse' });
      fireEvent.pointerMove(cell(2, 1), { pointerType: 'mouse' });
      expect(document.querySelector('[class*=fillPreview]')).not.toBeNull();
      fireEvent.pointerUp(document.body);
      expect(document.querySelector('[class*=fillPreview]')).toBeNull();
      expect(text(1, 1)).toBe('4');
      expect(text(2, 1)).toBe('6');
      expect(text(3, 1)).toBe('');
      expect(address()).toBe('B1:B3');
      expect(handleDown.onChange).toHaveBeenCalledTimes(1);
      handleDown.unmount();

      // Fills up, left, and right.
      const dirs = setup({
        defaultValue: [
          ['', '', '', ''],
          ['', 'x', '', ''],
        ],
      });
      const fill = (row: number, col: number) => {
        fireEvent.pointerDown(screen.getByTestId('spreadsheet-fill-handle'), {
          pointerType: 'mouse',
          button: 0,
        });
        fireEvent.pointerMove(cell(row, col), { pointerType: 'mouse' });
        fireEvent.pointerUp(document.body);
      };
      fireEvent.pointerDown(cell(1, 1), { pointerType: 'mouse', button: 0 });
      fireEvent.pointerUp(document.body);
      fill(0, 1);
      expect(text(0, 1)).toBe('x');
      expect(address()).toBe('B1:B2');
      fill(1, 3);
      expect(text(0, 3)).toBe('x');
      expect(text(1, 3)).toBe('x');
      fill(0, 0);
      expect(text(1, 0)).toBe('x');
      expect(address()).toBe('A1:D2');
      dirs.unmount();
    });

    it('does not fill when the drag is cancelled or ends on a header', () => {
      const { onChange } = setup();
      const handle = screen.getByTestId('spreadsheet-fill-handle');
      fireEvent.pointerDown(handle, { pointerType: 'mouse', button: 0 });
      fireEvent.pointerMove(cell(2, 0), { pointerType: 'mouse' });
      fireEvent.pointerCancel(document.body);
      expect(document.querySelector('[class*=fillPreview]')).toBeNull();
      fireEvent.pointerDown(handle, { pointerType: 'mouse', button: 0 });
      fireEvent.pointerMove(screen.getAllByRole('columnheader')[1], {
        pointerType: 'mouse',
      });
      fireEvent.pointerUp(document.body);
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('clipboard', () => {
    it('copies ranges, whole rows/columns, and trailing empty cells with Safari/selection support', async () => {
      const main = setup();
      await main.user.click(cell(2, 0));
      await main.user.keyboard('{Shift>}{ArrowDown}{ArrowRight}{/Shift}');
      expect(clipboard('copy')).toBe('Tea\t30\nTotal\t79');

      // Cancels beforecut and beforecopy on grid, not inside cells/editor.
      const fire = (type: string, target: Element) => {
        const event = new Event(type, { bubbles: true, cancelable: true });
        target.dispatchEvent(event);
        return event.defaultPrevented;
      };
      expect(fire('beforecut', main.grid)).toBe(true);
      expect(fire('beforecopy', main.grid)).toBe(true);
      expect(fire('beforecopy', cell(0, 0))).toBe(false);

      // Copies a whole column and a whole row up to the end of the data.
      fireEvent.pointerDown(screen.getAllByRole('columnheader')[1], {
        pointerType: 'mouse',
        button: 0,
      });
      fireEvent.pointerUp(document.body);
      expect(clipboard('copy')).toBe('Item\nCoffee\nTea\nTotal');

      fireEvent.pointerDown(screen.getAllByRole('rowheader')[1], {
        pointerType: 'mouse',
        button: 0,
      });
      fireEvent.pointerUp(document.body);
      expect(clipboard('copy')).toBe('Coffee\t49\t2');

      // Keeps a selection the user made on the page when copying.
      const outside = document.createElement('p');
      outside.textContent = 'Some text';
      document.body.append(outside);
      fireEvent.pointerDown(cell(1, 0), { pointerType: 'mouse', button: 0 });
      fireEvent.pointerUp(document.body);
      window.getSelection()!.selectAllChildren(outside);
      clipboard('copy', '', main.grid);
      expect(window.getSelection()!.anchorNode).toBe(outside);
      outside.remove();

      // Selects hidden text on Ctrl+C so Safari sends a copy event, and defers cut clear.
      await main.user.click(cell(1, 0));
      await main.user.keyboard('{Control>}c{/Control}');
      const selected = window.getSelection()!.anchorNode!;
      expect(main.grid.contains(selected)).toBe(true);
      expect(clipboard('copy', '', selected as Element)).toBe('Coffee');
      expect(window.getSelection()!.rangeCount).toBe(0);

      fireEvent.keyDown(main.grid, { key: 'x', ctrlKey: true });
      expect(text(1, 0)).toBe('Coffee');
      expect(clipboard('cut')).toBe('Coffee');
      expect(text(1, 0)).toBe('');
      expect(main.onChange).toHaveBeenCalledTimes(1);
      main.unmount();

      // Keeps empty cells at the end of a keyboard range, but trims on select-all.
      const trailing = setup({
        defaultValue: [[5]],
        rowCount: 2,
        columnCount: 2,
      });
      await trailing.user.click(cell(0, 0));
      await trailing.user.keyboard('{Shift>}{ArrowRight}{ArrowDown}{/Shift}');
      expect(clipboard('copy')).toBe('5\t\n\t');
      fireEvent.pointerDown(
        screen.getByRole('columnheader', { name: 'Select all' }),
        { pointerType: 'mouse', button: 0 },
      );
      fireEvent.pointerUp(document.body);
      expect(clipboard('copy')).toBe('5');
      await trailing.user.click(cell(0, 0));
      await trailing.user.keyboard('{Control>}a{/Control}');
      expect(clipboard('copy')).toBe('5');
      trailing.unmount();

      // Keeps the size of a copied range with empty cells at the end when pasted.
      const pasteEmpty = setup({ defaultValue: [[5]] });
      await pasteEmpty.user.click(cell(0, 0));
      await pasteEmpty.user.keyboard('{Shift>}{ArrowRight}{ArrowDown}{/Shift}');
      expect(clipboard('copy')).toBe('5\t\n\t');
      await pasteEmpty.user.click(cell(4, 0));
      clipboard('paste', '1\t1\n1\t1');
      await pasteEmpty.user.click(cell(4, 0));
      await pasteEmpty.user.keyboard('{Shift>}{ArrowRight}{ArrowDown}{/Shift}');
      clipboard('paste', copiedData);
      expect([text(4, 0), text(4, 1), text(5, 0), text(5, 1)]).toEqual([
        '5',
        '',
        '',
        '',
      ]);
      pasteEmpty.unmount();
    });

    it('pastes external TSV, ragged tables, body-targeted pastes, and ignores empty pastes', async () => {
      const main = setup();
      // Body paste before focus does nothing.
      clipboard('paste', 'x', document.body);
      expect(main.onChange).not.toHaveBeenCalled();

      // Ignores an empty paste.
      await main.user.click(cell(0, 0));
      await main.user.paste('');
      expect(main.onChange).not.toHaveBeenCalled();

      // Pastes TSV with quotes and CRLF from other apps.
      await main.user.click(cell(5, 0));
      await main.user.paste('a\tb\r\n"x\ty"\t2\n');
      expect(text(5, 0)).toBe('a');
      expect(text(5, 1)).toBe('b');
      expect(text(6, 0)).toBe('x\ty');
      expect(text(6, 1)).toBe('2');
      expect(address()).toBe('A6:B7');
      expect(lastData(main.onChange)[6]).toEqual(['x\ty', 2]);

      // Pastes when Firefox sends the paste event to document.body, without double-handling.
      main.onChange.mockClear();
      await main.user.click(cell(8, 0));
      clipboard('paste', 'a\tb', document.body);
      expect(text(8, 0)).toBe('a');
      expect(text(8, 1)).toBe('b');
      expect(main.onChange).toHaveBeenCalledTimes(1);
      clipboard('paste', 'c');
      expect(text(8, 0)).toBe('c');
      expect(main.onChange).toHaveBeenCalledTimes(2);

      // Pastes rows of different lengths.
      await main.user.click(cell(10, 0));
      await main.user.paste('a\nb\tc');
      expect(text(10, 1)).toBe('');
      expect(text(11, 1)).toBe('c');

      // Reads a formula in text from other apps like typed text.
      await main.user.click(cell(4, 0));
      clipboard('paste', '=1+2');
      expect(text(4, 0)).toBe('3');
      await main.user.keyboard('{F2}');
      expect(cellEditor()).toHaveValue('=1+2');
      await main.user.keyboard('{Escape}');
      main.unmount();

      // Pastes a ragged table into a small sheet without filling out every row.
      const ragged = setup({
        defaultValue: [
          ['x', 'x'],
          ['x', 'x'],
        ],
        rowCount: 2,
        columnCount: 2,
      });
      await ragged.user.click(cell(0, 0));
      const wide = Array.from({ length: 200 }, (_, i) => `w${i}`).join('\t');
      const rows = [wide, ...Array.from({ length: 199 }, (_, i) => `s${i}`)];
      clipboard('paste', rows.join('\n'));
      expect(lastData(ragged.onChange)).toEqual([
        ['w0', 'w1'],
        ['s0', ''],
      ]);
      ragged.unmount();
    });

    it('preserves and shifts formulas on internal/HTML copy and falls back to plain text on mismatch', async () => {
      const main = setup();
      // Puts an HTML table with spreadsheet marker on the clipboard.
      await main.user.click(cell(1, 0));
      await main.user.keyboard('{Shift>}{ArrowRight}{/Shift}');
      clipboard('copy');
      expect(copiedData['text/html']).toBe(
        `<table data-devmoods-spreadsheet="${copiedData[CLIP_TYPE_FOR_TEST]}">` +
          '<tr><td>Coffee</td><td>49</td></tr></table>',
      );

      // Keeps and shifts formulas when copied inside the sheet.
      await main.user.click(cell(3, 1));
      clipboard('copy');
      await main.user.click(cell(3, 2));
      clipboard('paste', copiedData);
      expect(text(3, 2)).toBe('5');
      await main.user.keyboard('{F2}');
      expect(cellEditor()).toHaveValue('=SUM(C2:C3)');
      await main.user.keyboard('{Escape}');

      // Keeps formulas when browser drops custom type but keeps HTML.
      await main.user.click(cell(3, 1));
      clipboard('copy');
      const { [CLIP_TYPE_FOR_TEST]: _, ...textAndHtml } = copiedData;
      await main.user.click(cell(3, 2));
      clipboard('paste', textAndHtml);
      await main.user.keyboard('{F2}');
      expect(cellEditor()).toHaveValue('=SUM(C2:C3)');
      await main.user.keyboard('{Escape}');

      // Keeps formulas from HTML when Windows changes line endings to CRLF.
      await main.user.click(cell(2, 1));
      await main.user.keyboard('{Shift>}{ArrowDown}{/Shift}');
      const multiCopied = clipboard('copy');
      const { [CLIP_TYPE_FOR_TEST]: _2, ...multiTextAndHtml } = copiedData;
      await main.user.click(cell(2, 2));
      clipboard('paste', {
        ...multiTextAndHtml,
        'text/plain': multiCopied.replace(/\n/g, '\r\n'),
      });
      await main.user.click(cell(3, 2));
      await main.user.keyboard('{F2}');
      expect(cellEditor()).toHaveValue('=SUM(C2:C3)');
      await main.user.keyboard('{Escape}');

      // Pastes plain text when HTML with our id came back with edited text.
      await main.user.click(cell(3, 1));
      clipboard('copy');
      await main.user.click(cell(3, 2));
      clipboard('paste', {
        'text/html': copiedData['text/html'],
        'text/plain': 'other',
      });
      await main.user.keyboard('{F2}');
      expect(cellEditor()).toHaveValue('other');
      await main.user.keyboard('{Escape}');

      // Pastes values of an older copy (not the latest), also from HTML.
      await main.user.click(cell(3, 1));
      clipboard('copy');
      const { [CLIP_TYPE_FOR_TEST]: _3, ...older } = copiedData;
      await main.user.click(cell(1, 0));
      clipboard('copy');
      await main.user.click(cell(3, 2));
      clipboard('paste', older);
      await main.user.keyboard('{F2}');
      expect(cellEditor()).toHaveValue('79');
      await main.user.keyboard('{Escape}');
      main.unmount();

      // Pastes plain text that happens to match a sheet copy as text, not formula.
      const plain = setup({ defaultValue: [[7, '=A1']] });
      await plain.user.click(cell(0, 1));
      expect(clipboard('copy')).toBe('7');
      await plain.user.click(cell(0, 2));
      clipboard('paste', '7');
      await plain.user.keyboard('{F2}');
      expect(cellEditor()).toHaveValue('7');
      plain.unmount();
    });

    it('tiles matching pastes, grows the sheet to fit, and clamps at sheet and column limits', async () => {
      const tiled = setup({ defaultValue: [['a', 'b']] });
      await tiled.user.click(cell(0, 0));
      await tiled.user.keyboard('{Shift>}{ArrowRight}{/Shift}');
      const copied = clipboard('copy');
      await tiled.user.click(cell(1, 0));
      await tiled.user.keyboard(
        '{Shift>}{ArrowDown}{ArrowRight}{ArrowRight}{ArrowRight}{/Shift}',
      );
      // Windows can change the line ends.
      clipboard('paste', {
        ...copiedData,
        'text/plain': copied.replace(/\n/g, '\r\n'),
      });
      expect(text(2, 3)).toBe('b');
      expect(address()).toBe('A2:D3');

      // A selection that does not fit gets one copy.
      await tiled.user.click(cell(4, 0));
      await tiled.user.keyboard('{Shift>}{ArrowRight}{ArrowRight}{/Shift}');
      clipboard('paste', copiedData);
      expect(address()).toBe('A5:B5');
      expect(text(4, 2)).toBe('');
      tiled.unmount();

      // Grows the sheet to fit a large paste.
      const growing = setup({ defaultValue: [] });
      await growing.user.click(
        screen.getByRole('textbox', { name: 'Cell address' }),
      );
      await growing.user.keyboard('Z100{Enter}');
      const rows = Array.from({ length: 100_000 }, (_, i) => `${i}\t${i}`);
      clipboard('paste', rows.join('\n'));
      const data = lastData(growing.onChange);
      expect(data).toHaveLength(100_099);
      expect(data[100_098]).toHaveLength(27);
      expect(data[100_098]?.[26]).toBe(99999);
      expect(screen.getByRole('grid')).toHaveAttribute(
        'aria-rowcount',
        '100120',
      );
      expect(address()).toBe('Z100:AA100099');
      growing.unmount();

      // Pastes no more columns than the sheet can have (16,384).
      const maxCols = setup({ defaultValue: [], rowCount: 5 });
      await maxCols.user.click(cell(0, 0));
      clipboard('paste', Array(20_000).fill('x').join('\t'));
      expect(lastData(maxCols.onChange)[0]).toHaveLength(16_384);
      maxCols.unmount();

      // Stops a paste at the edge of a fixed-size sheet.
      const fixed = setup({ rowCount: 3, columnCount: 2 });
      await fixed.user.click(cell(2, 1));
      await fixed.user.paste('1\t2\n3\t4');
      expect(address()).toBe('B3');
      expect(text(2, 1)).toBe('1');
      fixed.unmount();
    });

    it('cuts without moving formulas, respects readOnly, and leaves editor clipboard to browser', async () => {
      const cutSheet = setup();
      await cutSheet.user.click(cell(3, 1));
      const copied = clipboard('cut');
      expect(text(3, 1)).toBe('');
      expect(copied).toBe('79');
      await cutSheet.user.click(cell(5, 1));
      clipboard('paste', copiedData);
      await cutSheet.user.keyboard('{F2}');
      expect(cellEditor()).toHaveValue('=SUM(B2:B3)');
      await cutSheet.user.keyboard('{Escape}');

      // Leaves copy and paste in the editor to the browser.
      await cutSheet.user.click(cell(0, 0));
      await cutSheet.user.keyboard('{F2}');
      await cutSheet.user.paste('pasted');
      expect(cellEditor()).toHaveValue('Itempasted');
      expect(clipboard('copy')).toBe('');
      expect(clipboard('cut')).toBe('');
      await cutSheet.user.keyboard('{Enter}');
      expect(text(0, 0)).toBe('Itempasted');
      cutSheet.unmount();

      // Copies but does not cut or paste when read only.
      const ro = setup({ readOnly: true });
      await ro.user.click(cell(0, 0));
      expect(clipboard('cut')).toBe('Item');
      expect(text(0, 0)).toBe('Item');
      clipboard('paste', 'x');
      expect(text(0, 0)).toBe('Item');
      expect(ro.onChange).not.toHaveBeenCalled();
      ro.unmount();
    });

    it('shares formulas between sheets in one tab but not across separate module instances', async () => {
      const user = userEvent.setup();
      const sameTab = render(
        <>
          <Spreadsheet label="One" defaultValue={[[1, '=A1*2']]} />
          <Spreadsheet label="Two" defaultValue={[[5]]} />
        </>,
      );
      const [one, two] = screen.getAllByRole('grid');
      await user.click(one.querySelector('[data-row="0"] [data-col="1"]')!);
      clipboard('copy');
      await user.click(two.querySelector('[data-row="0"] [data-col="1"]')!);
      clipboard('paste', copiedData);
      expect(
        two.querySelector('[data-row="0"] [data-col="1"]'),
      ).toHaveTextContent('10');
      sameTab.unmount();

      // Each tab loads the module anew. Both count their copies from 1.
      vi.resetModules();
      const other = await import('./Spreadsheet');
      const otherTab = render(
        <>
          <Spreadsheet label="Here" defaultValue={[['alpha', '=A1']]} />
          <other.Spreadsheet label="There" defaultValue={[['beta']]} />
        </>,
      );
      const [here, there] = screen.getAllByRole('grid');
      await user.click(here.querySelector('[data-row="0"] [data-col="1"]')!);
      clipboard('copy');
      await user.click(there.querySelector('[data-row="0"] [data-col="0"]')!);
      const fromThere = { ...copiedData };
      clipboard('copy');
      const second = { ...copiedData };
      expect(second[CLIP_TYPE_FOR_TEST]).not.toBe(
        fromThere[CLIP_TYPE_FOR_TEST],
      );
      await user.click(here.querySelector('[data-row="0"] [data-col="2"]')!);
      clipboard('paste', second);
      expect(
        here.querySelector('[data-row="0"] [data-col="2"]'),
      ).toHaveTextContent('beta');
      otherTab.unmount();
    });
  });

  describe('changes from outside while the user works', () => {
    const OTHER: SpreadsheetData = [['other', 'file']];

    it('handles active fill drags across data changes, readOnly transitions, unmount, and multi-pointer', () => {
      // Stops a fill when the parent gives other data.
      const onDataChange = vi.fn();
      const dataSwap = render(
        <Spreadsheet value={[['a'], ['b']]} onChange={onDataChange} />,
      );
      fireEvent.pointerDown(screen.getByTestId('spreadsheet-fill-handle'), {
        pointerType: 'mouse',
        button: 0,
        pointerId: 1,
      });
      fireEvent.pointerMove(cell(2, 0), { pointerType: 'mouse', pointerId: 1 });
      dataSwap.rerender(<Spreadsheet value={OTHER} onChange={onDataChange} />);
      expect(document.querySelector('[class*=fillPreview]')).toBeNull();
      fireEvent.pointerUp(document.body, { pointerId: 1 });
      expect(onDataChange).not.toHaveBeenCalled();
      expect(text(0, 0)).toBe('other');
      dataSwap.unmount();

      // Stops a fill when the sheet turns read only or unmounts.
      const onRoChange = vi.fn();
      const roFill = render(
        <Spreadsheet defaultValue={[['a']]} onChange={onRoChange} />,
      );
      fireEvent.pointerDown(screen.getByTestId('spreadsheet-fill-handle'), {
        pointerType: 'mouse',
        button: 0,
        pointerId: 1,
      });
      fireEvent.pointerMove(cell(2, 0), { pointerType: 'mouse', pointerId: 1 });
      roFill.rerender(
        <Spreadsheet defaultValue={[['a']]} onChange={onRoChange} readOnly />,
      );
      fireEvent.pointerUp(document.body, { pointerId: 1 });
      expect(onRoChange).not.toHaveBeenCalled();

      roFill.rerender(
        <Spreadsheet defaultValue={[['a']]} onChange={onRoChange} />,
      );
      fireEvent.pointerDown(screen.getByTestId('spreadsheet-fill-handle'), {
        pointerType: 'mouse',
        button: 0,
        pointerId: 1,
      });
      roFill.unmount();
      fireEvent.pointerUp(document.body, { pointerId: 1 });
      expect(onRoChange).not.toHaveBeenCalled();

      // Continues fill when parent renders a new readOnly function, applying latest lock on drop.
      const onFnChange = vi.fn();
      const sheet = (readOnly: (row: number, col: number) => boolean) => (
        <Spreadsheet
          defaultValue={[['a', 'label']]}
          readOnly={readOnly}
          onChange={onFnChange}
        />
      );
      const fnFill = render(sheet((_row, col) => col === 1));
      fireEvent.pointerDown(screen.getByTestId('spreadsheet-fill-handle'), {
        pointerType: 'mouse',
        button: 0,
        pointerId: 1,
      });
      fireEvent.pointerMove(cell(2, 0), { pointerType: 'mouse', pointerId: 1 });
      fnFill.rerender(sheet((_row, col) => col === 1));
      expect(document.querySelector('[class*=fillPreview]')).not.toBeNull();
      fnFill.rerender(sheet((row, col) => col === 1 || row === 2));
      fireEvent.pointerUp(document.body, { pointerId: 1 });
      expect(onFnChange).toHaveBeenCalledTimes(1);
      expect(lastData(onFnChange)).toEqual([['a', 'label'], ['a']]);
      fnFill.unmount();

      // Follows only the pointer that started the fill.
      const multi = setup({ defaultValue: [['a']] });
      fireEvent.pointerDown(screen.getByTestId('spreadsheet-fill-handle'), {
        pointerType: 'touch',
        button: 0,
        pointerId: 1,
      });
      fireEvent.pointerMove(cell(2, 0), { pointerType: 'touch', pointerId: 2 });
      fireEvent.pointerCancel(document.body, { pointerId: 2 });
      fireEvent.pointerUp(document.body, { pointerId: 2 });
      expect(document.querySelector('[class*=fillPreview]')).toBeNull();
      fireEvent.pointerMove(cell(2, 0), { pointerType: 'touch', pointerId: 1 });
      expect(document.querySelector('[class*=fillPreview]')).not.toBeNull();
      fireEvent.pointerUp(document.body, { pointerId: 1 });
      expect(lastData(multi.onChange)).toEqual([['a'], ['a'], ['a']]);
      multi.unmount();
    });

    it('closes or preserves active edits on external data and readOnly changes', async () => {
      const user = userEvent.setup();

      // Closes an edit when the parent gives other data.
      const onOtherChange = vi.fn();
      const otherData = render(
        <Spreadsheet value={[['a']]} onChange={onOtherChange} />,
      );
      await user.click(cell(0, 0));
      await user.keyboard('draft');
      otherData.rerender(
        <Spreadsheet value={OTHER} onChange={onOtherChange} />,
      );
      expect(cellEditor()).toBeNull();
      await user.keyboard('{Enter}');
      expect(onOtherChange).not.toHaveBeenCalled();
      expect(text(0, 0)).toBe('other');
      otherData.unmount();

      // Keeps an edit when the parent gives a new array with the same cell.
      const onSameCellChange = vi.fn();
      const sameCell = render(
        <Spreadsheet value={[['a', 'b']]} onChange={onSameCellChange} />,
      );
      await user.click(cell(0, 0));
      await user.keyboard('draft');
      sameCell.rerender(
        <Spreadsheet value={[['a', 'changed']]} onChange={onSameCellChange} />,
      );
      expect(cellEditor()).toHaveValue('draft');
      await user.keyboard('{Enter}');
      expect(lastData(onSameCellChange)).toEqual([['draft', 'changed']]);
      sameCell.unmount();

      // Closes an edit when the sheet turns read only.
      const onRoChange = vi.fn();
      const turnRo = render(
        <Spreadsheet value={[['a']]} onChange={onRoChange} />,
      );
      await user.click(cell(0, 0));
      await user.keyboard('draft');
      const bar = formulaBar();
      turnRo.rerender(
        <Spreadsheet value={[['a']]} onChange={onRoChange} readOnly />,
      );
      expect(cellEditor()).toBeNull();
      // A blur of a field that was open does not save either.
      fireEvent.blur(bar);
      await user.keyboard('{Enter}');
      expect(onRoChange).not.toHaveBeenCalled();
      turnRo.unmount();
    });

    it('closes edits and stops fills when the sheet shrinks', async () => {
      const onSizedChange = vi.fn();
      function Sized({ size }: { size: number }) {
        return (
          <Spreadsheet
            defaultValue={[
              ['a', 'b'],
              ['c', 'd'],
            ]}
            rowCount={size}
            columnCount={size}
            onChange={onSizedChange}
          />
        );
      }
      const user = userEvent.setup();

      // Closes an edit of a cell whose row and column are gone.
      const cellGone = render(<Sized size={2} />);
      await user.click(cell(1, 1));
      await user.keyboard('draft');
      cellGone.rerender(<Sized size={1} />);
      expect(cellEditor()).toBeNull();
      await user.keyboard('{Enter}');
      fireEvent.blur(formulaBar());
      expect(onSizedChange).not.toHaveBeenCalled();
      cellGone.unmount();

      // Closes an edit of a column that is gone.
      const colGone = render(<Sized size={2} />);
      await user.click(cell(0, 1));
      await user.keyboard('draft');
      colGone.rerender(<Sized size={1} />);
      expect(cellEditor()).toBeNull();
      await user.keyboard('{Enter}');
      expect(onSizedChange).not.toHaveBeenCalled();
      colGone.unmount();

      // Stops a fill when the sheet shrinks.
      const fillShrink = render(<Sized size={3} />);
      fireEvent.pointerDown(screen.getByTestId('spreadsheet-fill-handle'), {
        pointerType: 'mouse',
        button: 0,
        pointerId: 1,
      });
      fireEvent.pointerMove(cell(2, 0), { pointerType: 'mouse', pointerId: 1 });
      fillShrink.rerender(<Sized size={2} />);
      fireEvent.pointerUp(document.body, { pointerId: 1 });
      expect(onSizedChange).not.toHaveBeenCalled();
      fillShrink.unmount();
    });
  });

  describe('columns', () => {
    it('shows column titles and formats numbers per column and locale', async () => {
      const titled = setup({
        columns: [{ title: 'Item' }, {}, { title: 'Units' }],
      });
      const headers = screen.getAllByRole('columnheader');
      expect(headers[1]).toHaveAccessibleName('A Item');
      expect(headers[1].querySelector('[title]')).toHaveAttribute(
        'title',
        'Item',
      );
      expect(headers[2]).toHaveAccessibleName('B');
      expect(headers[3]).toHaveTextContent('C Units');
      expect(headers[4]).toHaveAccessibleName('D');
      titled.unmount();

      const formatted = setup({
        locale: 'en',
        columns: [
          {},
          { format: { style: 'currency', currency: 'USD' } },
          { format: { style: 'percent' } },
        ],
        defaultValue: [
          ['Item', 'Price', 'Share'],
          ['Coffee', 1234.5, 0.25],
          ['Tea', 30, '50%'],
          ['Total', '=SUM(B2:B3)', 'none'],
        ],
      });
      expect(text(1, 1)).toBe('$1,234.50');
      expect(text(3, 1)).toBe('$1,264.50');
      expect(text(1, 2)).toBe('25%');
      expect(text(2, 2)).toBe('50%');
      // Text and numbers in other columns are left as they are.
      expect(text(0, 1)).toBe('Price');
      expect(text(3, 2)).toBe('none');
      await formatted.user.click(cell(1, 1));
      const active = document.getElementById(
        formatted.grid.getAttribute('aria-activedescendant')!,
      );
      expect(active).toHaveAccessibleName('$1,234.50 B2');
      // The formula bar, the editor and a copy have the plain number.
      expect(formulaBar()).toHaveValue('1234.5');
      expect(clipboard('copy')).toBe('1234.5');
      await formatted.user.keyboard('{Shift>}{ArrowDown}{/Shift}');
      expect(screen.getByText('Sum: $1,264.50')).toBeInTheDocument();
      expect(screen.getByText('Average: $632.25')).toBeInTheDocument();
      // A selection over more columns has no one format.
      await formatted.user.keyboard('{Shift>}{ArrowRight}{/Shift}');
      expect(screen.getByText('Sum: 1265.25')).toBeInTheDocument();
      formatted.unmount();

      // Formats numbers in English when no language is set.
      const numberFormat = vi.spyOn(Intl, 'NumberFormat');
      onTestFinished(() => numberFormat.mockRestore());
      const defaultLocale = setup({
        columns: [{}, { format: { minimumFractionDigits: 2 } }],
      });
      expect(numberFormat).toHaveBeenCalledWith(['en'], {
        minimumFractionDigits: 2,
      });
      expect(text(1, 1)).toBe('49.00');
      defaultLocale.unmount();
    });

    it('resizes columns by dragging, double-clicking, and keyboard shortcuts with onColumnResize', async () => {
      const onColumnResize = vi.fn();
      const drag = setup({ columns: [{ width: 150 }], onColumnResize });
      const header = screen.getAllByRole('columnheader')[1];
      expect(header).toHaveStyle({ width: '150px' });
      const handle = header.querySelector('[aria-hidden]')!;
      fireEvent.pointerDown(handle, { pointerId: 1, clientX: 100 });
      fireEvent.pointerMove(handle, { pointerId: 1, clientX: 130 });
      fireEvent.pointerMove(handle, { pointerId: 1, clientX: 160 });
      expect(header).toHaveStyle({ width: '210px' });
      expect(cell(0, 0)).toHaveStyle({ width: '210px' });
      // Once, when the drag ends.
      expect(onColumnResize).not.toHaveBeenCalled();
      fireEvent.pointerUp(handle, { pointerId: 1 });
      expect(onColumnResize).toHaveBeenCalledExactlyOnceWith(0, 210);
      // The resize does not select the column.
      expect(address()).toBe('A1');

      // A click without movement does not notify.
      fireEvent.pointerDown(handle, { pointerId: 1, clientX: 100 });
      fireEvent.pointerUp(handle, { pointerId: 1 });
      expect(onColumnResize).toHaveBeenCalledTimes(1);

      // Clamps to minimum width and ignores moves after pointerUp.
      fireEvent.pointerDown(handle, { pointerId: 1, clientX: 100 });
      fireEvent.pointerMove(handle, { pointerId: 1, clientX: -500 });
      fireEvent.pointerMove(handle, { pointerId: 1, clientX: -600 });
      expect(header).toHaveStyle({ width: '24px' });
      fireEvent.pointerUp(handle, { pointerId: 1 });
      fireEvent.pointerMove(handle, { pointerId: 1, clientX: 300 });
      expect(header).toHaveStyle({ width: '24px' });

      // Double-clicking resets to initial width.
      fireEvent.doubleClick(handle);
      expect(header).toHaveStyle({ width: '150px' });
      expect(onColumnResize).toHaveBeenLastCalledWith(0, 150);
      expect(screen.getAllByRole('columnheader')[2]).toHaveStyle({
        width: '100px',
      });

      // Resizes the active column with Alt+Shift+Arrow keys and announces width.
      await drag.user.click(cell(0, 1));
      await drag.user.keyboard('{Alt>}{Shift>}{ArrowRight}{ArrowRight}');
      expect(cell(0, 1)).toHaveStyle({ width: '120px' });
      expect(announcement()).toHaveTextContent('Column B, 120 pixels wide');
      await drag.user.keyboard('{ArrowLeft}{/Shift}{/Alt}');
      expect(screen.getAllByRole('columnheader')[2]).toHaveStyle({
        width: '110px',
      });
      expect(announcement()).toHaveTextContent('Column B, 110 pixels wide');
      expect(address()).toBe('B1');
      expect(cellEditor()).not.toBeInTheDocument();
      expect(drag.grid).toHaveFocus();
      expect(cell(0, 0)).toHaveStyle({ width: '150px' });

      await drag.user.keyboard('{Alt>}{Shift>}0{/Shift}{/Alt}');
      expect(onColumnResize.mock.calls.slice(-2)).toEqual([
        [1, 110],
        [1, 100],
      ]);

      // Never narrower than the smallest width, and clears announcement on move.
      await drag.user.keyboard(
        `{Alt>}{Shift>}${'{ArrowLeft}'.repeat(12)}{/Shift}{/Alt}`,
      );
      expect(cell(0, 1)).toHaveStyle({ width: '24px' });
      expect(announcement()).toHaveTextContent('Column B, 24 pixels wide');
      await drag.user.keyboard('{ArrowLeft}');
      expect(announcement()).toBeEmptyDOMElement();
      drag.unmount();

      // Resets column width with Mac Option+Shift+0 in readOnly mode; leaves other Alt+Shift keys alone.
      const roKeys = setup({ columns: [{ width: 150 }], readOnly: true });
      await roKeys.user.click(cell(0, 0));
      await roKeys.user.keyboard('{Alt>}{Shift>}{ArrowRight}{/Shift}{/Alt}');
      expect(cell(0, 0)).toHaveStyle({ width: '160px' });
      fireEvent.keyDown(roKeys.grid, {
        key: '‚',
        code: 'Digit0',
        altKey: true,
        shiftKey: true,
      });
      expect(cell(0, 0)).toHaveStyle({ width: '150px' });
      expect(announcement()).toHaveTextContent('Column A, 150 pixels wide');
      await roKeys.user.keyboard('{ArrowRight}{Alt>}{Shift>}0{/Shift}{/Alt}');
      expect(cell(0, 1)).toHaveStyle({ width: '100px' });
      expect(announcement()).toHaveTextContent('Column B, 100 pixels wide');
      await roKeys.user.keyboard('{Alt>}{Shift>}{ArrowDown}{/Shift}{/Alt}');
      expect(address()).toBe('B1:B2');
      roKeys.unmount();
    });
  });

  describe('name box and status bar', () => {
    it('name box selects cells/ranges, ignores invalid input, and clamps/scrolls past the edge', async () => {
      const basic = setup();
      const nameBox = screen.getByRole('textbox', { name: 'Cell address' });
      await basic.user.click(nameBox);
      await basic.user.keyboard('c3{Enter}');
      expect(basic.grid).toHaveFocus();
      expect(address()).toBe('C3');
      await basic.user.click(nameBox);
      await basic.user.keyboard('A1:B2{Enter}');
      expect(address()).toBe('A1:B2');
      await basic.user.click(nameBox);
      await basic.user.keyboard('nope{Enter}');
      expect(address()).toBe('A1:B2');
      await basic.user.click(nameBox);
      await basic.user.keyboard('D4{Escape}');
      expect(basic.grid).toHaveFocus();
      expect(address()).toBe('A1:B2');
      await basic.user.click(nameBox);
      await basic.user.keyboard('x');
      await basic.user.click(cell(0, 0));
      expect(address()).toBe('A1');
      basic.unmount();

      const clamped = setup({
        defaultValue: [],
        rowCount: 100,
        columnCount: 40,
      });
      scrollable(clamped.grid);
      Object.defineProperty(clamped.grid, 'clientHeight', { value: 332 });
      Object.defineProperty(clamped.grid, 'clientWidth', { value: 548 });
      await clamped.user.click(
        screen.getByRole('textbox', { name: 'Cell address' }),
      );
      await clamped.user.keyboard('ZZ1{Enter}');
      expect(address()).toBe('AN1');
      expect(clamped.grid.scrollLeft).toBe(4000 - 500);
      clamped.unmount();
    });

    it('status bar shows sum, average, and count of the selection', async () => {
      const { user } = setup();
      await user.click(cell(0, 1));
      expect(screen.queryByText(/Sum/)).not.toBeInTheDocument();
      await user.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}');
      expect(screen.getByText('Sum: 79')).toBeVisible();
      expect(screen.getByText('Average: 39.5')).toBeVisible();
      expect(screen.getByText('Count: 3')).toBeVisible();
      await user.click(cell(0, 0));
      await user.keyboard('{Shift>}{ArrowDown}{/Shift}');
      expect(screen.queryByText(/Sum/)).not.toBeInTheDocument();
      expect(screen.getByText('Count: 2')).toBeVisible();
    });

    it('status bar sums large selections in chunks, keeps bar stable, and restarts on data change', () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      onTestFinished(() => {
        vi.useRealTimers();
      });

      const big: SpreadsheetData = Array.from({ length: 30_000 }, (_, i) => [
        1,
        i < 15_000 ? 2 : 3,
      ]);
      const header = (col: number) => screen.getAllByRole('columnheader')[col];
      const selectColumn = (col: number) => {
        fireEvent.pointerDown(header(col), { pointerType: 'mouse', button: 0 });
        fireEvent.pointerUp(document.body);
      };

      const chunked = setup({ defaultValue: big });
      const bar = document.querySelector('[class*="statusBar"]');
      expect(bar).not.toBeNull();
      selectColumn(1);
      // Not summed yet: the page takes input first, and the bar stays mounted.
      expect(screen.queryByText(/Sum/)).not.toBeInTheDocument();
      expect(document.querySelector('[class*="statusBar"]')).toBe(bar);
      act(() => {
        vi.advanceTimersToNextTimer();
      });
      expect(screen.queryByText(/Sum/)).not.toBeInTheDocument();
      // A new selection before the first one is done replaces it.
      selectColumn(2);
      act(() => {
        vi.runAllTimers();
      });
      expect(screen.getByText('Sum: 75000')).toBeVisible();
      expect(screen.queryByText('Sum: 30000')).not.toBeInTheDocument();
      chunked.unmount();

      // Starts over when controlled data changes.
      const onChange = vi.fn();
      const controlled = render(
        <Spreadsheet value={big} onChange={onChange} />,
      );
      selectColumn(1);
      act(() => {
        vi.runAllTimers();
      });
      expect(screen.getByText('Sum: 30000')).toBeVisible();
      controlled.rerender(
        <Spreadsheet value={big.map(() => [2])} onChange={onChange} />,
      );
      expect(screen.queryByText(/Sum/)).not.toBeInTheDocument();
      act(() => {
        vi.runAllTimers();
      });
      expect(screen.getByText('Sum: 60000')).toBeVisible();
      controlled.unmount();
    });
  });

  describe('controlled', () => {
    it('reports changes, honors parent rejections, and resets undo history on external data', async () => {
      const user = userEvent.setup();

      function Controlled() {
        const [value, setValue] = useState<SpreadsheetData>([['a']]);
        return (
          <>
            <Spreadsheet value={value} onChange={setValue} />
            <output>{String(value[0]?.[0])}</output>
          </>
        );
      }
      const basic = render(<Controlled />);
      await user.click(cell(0, 0));
      await user.keyboard('b{Enter}');
      expect(screen.getByRole('status')).toHaveTextContent('b');
      expect(text(0, 0)).toBe('b');
      basic.unmount();

      // Shows what the parent gives even when it ignores a change.
      const onIgnored = vi.fn();
      const ignored = render(
        <Spreadsheet value={[['a']]} onChange={onIgnored} />,
      );
      await user.click(cell(0, 0));
      await user.keyboard('b{Enter}');
      expect(onIgnored).toHaveBeenCalledWith([['b']]);
      expect(text(0, 0)).toBe('a');
      ignored.unmount();

      // Forgets undo history when parent gives other data.
      const onReset = vi.fn();
      const reset = render(<Spreadsheet value={[['a']]} onChange={onReset} />);
      await user.click(cell(0, 0));
      await user.keyboard('b{Enter}');
      reset.rerender(
        <Spreadsheet value={lastData(onReset)} onChange={onReset} />,
      );
      await user.keyboard('{Control>}z{/Control}');
      expect(lastData(onReset)).toEqual([['a']]);
      reset.rerender(<Spreadsheet value={[['new']]} onChange={onReset} />);
      onReset.mockClear();
      await user.keyboard('{Control>}z{/Control}{Control>}y{/Control}');
      expect(onReset).not.toHaveBeenCalled();
      reset.unmount();

      // A change the parent says no to can not be undone.
      const onReject = vi.fn();
      const reject = render(
        <Spreadsheet value={[['a']]} onChange={onReject} />,
      );
      await user.click(cell(0, 0));
      await user.keyboard('b{Enter}');
      await user.click(cell(0, 0));
      await user.keyboard('c{Enter}');
      reject.rerender(
        <Spreadsheet value={lastData(onReject)} onChange={onReject} />,
      );
      expect(text(0, 0)).toBe('c');

      await user.keyboard('{Control>}z{/Control}');
      expect(lastData(onReject)).toEqual([['a']]);
      reject.rerender(
        <Spreadsheet value={lastData(onReject)} onChange={onReject} />,
      );
      onReject.mockClear();
      // Only one change to undo.
      await user.keyboard('{Control>}z{/Control}');
      expect(onReject).not.toHaveBeenCalled();
      await user.keyboard('{Control>}y{/Control}');
      expect(lastData(onReject)).toEqual([['c']]);
      reject.unmount();
    });
  });
});
