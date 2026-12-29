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
  it('shows a grid with headers and computed values', () => {
    const { grid } = setup();

    expect(grid).toHaveAccessibleName('Spreadsheet');
    expect(grid).toHaveAttribute('aria-rowcount', '101');
    expect(grid).toHaveAttribute('aria-colcount', '27');
    expect(screen.getAllByRole('columnheader')[1]).toHaveTextContent('A');
    expect(screen.getAllByRole('rowheader')[0]).toHaveTextContent('1');
    expect(text(0, 0)).toBe('Item');
    expect(text(3, 1)).toBe('79');
    expect(cell(3, 1)).toHaveAttribute('data-type', 'number');
    expect(cell(0, 0)).not.toHaveAttribute('data-type');
    expect(cell(0, 0)).toHaveAttribute('aria-selected', 'true');
    expect(cell(0, 1)).toHaveAttribute('aria-selected', 'false');
    expect(grid).toHaveAttribute('aria-activedescendant', cell(0, 0).id);
  });

  it('names the active cell with its value and address', async () => {
    const { user, grid } = setup();
    const active = () =>
      document.getElementById(grid.getAttribute('aria-activedescendant')!);

    expect(active()).toHaveAccessibleName('Item A1');
    // Only the active cell, so the other cells are named by their text.
    expect(cell(0, 0)).toHaveAttribute('aria-label');
    expect(cell(0, 1)).not.toHaveAttribute('aria-label');

    await user.click(grid);
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowRight}');

    expect(cell(0, 0)).not.toHaveAttribute('aria-label');
    // The value, not the formula.
    expect(active()).toHaveAccessibleName('79 B4');

    // An empty cell has a name too.
    await user.keyboard('{ArrowDown}');

    expect(active()).toHaveAccessibleName('B5');
  });

  it('marks booleans and errors', () => {
    setup({ defaultValue: [[true, '=1/0']] });

    expect(cell(0, 0)).toHaveAttribute('data-type', 'boolean');
    expect(cell(0, 1)).toHaveAttribute('data-type', 'error');
    expect(text(0, 1)).toBe('#DIV/0!');
  });

  it('keeps the className, style and ref of the user', () => {
    const ref = createRef<HTMLDivElement>();
    setup({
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
  });

  it('works without data', () => {
    render(<Spreadsheet rowCount={0} columnCount={0} />);

    expect(screen.getByRole('grid')).toHaveAttribute('aria-rowcount', '2');
    expect(text(0, 0)).toBe('');
  });

  it('uses the texts of the locale', () => {
    render(
      <LocaleProvider locale="nb" texts={nbTexts}>
        <Spreadsheet />
      </LocaleProvider>,
    );

    expect(screen.getByRole('grid')).toHaveAccessibleName('Regneark');
    expect(screen.getByRole('textbox', { name: 'Celleadresse' })).toBeVisible();
  });

  describe('numbers in Norwegian', () => {
    it('reads and shows numbers with a comma', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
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
    });

    it('follows the locale prop, and starts anew when it changes', () => {
      const { rerender } = render(
        <Spreadsheet locale="nb" defaultValue={[['1,5', '=A1*2']]} />,
      );

      expect(text(0, 1)).toBe('3');

      rerender(<Spreadsheet locale="en" defaultValue={[['1,5', '=A1*2']]} />);

      // In English, 1,5 is text.
      expect(text(0, 1)).toBe('#VALUE!');
    });
  });

  it('reads a locale prop like de_DE as de-DE', () => {
    render(
      <Spreadsheet
        locale="de_DE"
        columns={[{ format: { style: 'currency', currency: 'EUR' } }]}
        defaultValue={[['1,5'], ['=A1*2']]}
      />,
    );

    expect(text(1, 0)).toMatch(/^3,00\s€$/);
  });

  it('can hide the formula bar and the status bar', () => {
    setup({ formulaBar: false, statusBar: false });

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByText(/Count/)).not.toBeInTheDocument();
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

    it('renders the rows and columns in view, and more when scrolled', () => {
      const { grid } = setup({ defaultValue: DATA_100K });
      scrollable(grid);
      size(grid, 500, 332);
      fireEvent.scroll(grid);

      // The header, 9.4 rows in view and 6 more.
      expect(screen.getAllByRole('row')).toHaveLength(1 + 11 + 6);
      // 4.5 columns in view and 2 more.
      expect(
        document.querySelectorAll('[data-row="0"] [role=gridcell]'),
      ).toHaveLength(7);

      grid.scrollTop = 32 * 50_000;
      grid.scrollLeft = 1000;
      fireEvent.scroll(grid);

      expect(text(50_000, -1)).toBe('50001');
      expect(document.querySelector('[data-row="0"]')).toBeNull();
      expect(
        document.querySelector('[data-row="50000"] [data-col="12"]'),
      ).not.toBeNull();
      expect(
        document.querySelector('[data-row="50000"] [data-col="5"]'),
      ).toBeNull();
    });

    it('does not render again on a scroll that shows the same rows', () => {
      const { grid } = setup({ defaultValue: DATA_100K });
      size(grid, 500, 332);
      fireEvent.scroll(grid);
      const first = cell(1, 0);
      grid.scrollTop = 4;
      fireEvent.scroll(grid);

      expect(cell(1, 0)).toBe(first);
    });

    it('renders the first rows when the window has no size yet', () => {
      const { grid } = setup({ defaultValue: DATA_100K });
      vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(0);
      vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(0);
      size(grid, 500, 332);
      fireEvent.scroll(grid);

      expect(screen.getAllByRole('row')).toHaveLength(1 + 11 + 6);

      vi.restoreAllMocks();
    });

    it('renders the part of a tall grid the page is scrolled to', () => {
      const { grid, unmount } = setup({ defaultValue: DATA_100K });
      // 3200 pixels tall, in a window of 768. The page is scrolled 2000
      // pixels down the grid.
      size(grid, 500, 3200);
      vi.spyOn(grid, 'getBoundingClientRect').mockReturnValue({
        top: -2000,
        left: 0,
        width: 500,
        height: 3200,
      } as DOMRect);
      fireEvent.scroll(window);

      // Row 2000 / 32 = 62 is at the top of the window.
      expect(document.querySelector('[data-row="70"]')).not.toBeNull();
      expect(document.querySelector('[data-row="10"]')).toBeNull();

      // The grid's own scroll is handled by the grid.
      fireEvent.scroll(grid);

      expect(document.querySelector('[data-row="70"]')).not.toBeNull();

      unmount();
      vi.restoreAllMocks();
    });

    it('renders no more than the window can show', () => {
      // Without the CSS, the grid is as tall as all its rows.
      const { grid } = setup({ defaultValue: DATA_100K });
      size(grid, 100_000, 3_200_000);
      fireEvent.scroll(grid);

      // jsdom's window is 768 pixels tall: 23 rows and 6 more.
      expect(screen.getAllByRole('row').length).toBeLessThan(40);
    });

    it('follows the size of the grid', () => {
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
      const { grid, unmount } = setup({ defaultValue: DATA_100K });

      expect(observe).toHaveBeenCalledWith(grid);

      size(grid, 500, 172);
      act(() => callback([], {} as ResizeObserver));

      expect(screen.getAllByRole('row')).toHaveLength(1 + 6 + 6);

      unmount();
      vi.stubGlobal('ResizeObserver', original);
    });
  });

  describe('selection', () => {
    it('selects a cell on click and a range with shift', async () => {
      const { user, grid } = setup();
      await user.click(cell(1, 1));

      expect(grid).toHaveFocus();
      expect(address()).toBe('B2');
      expect(formulaBar()).toHaveValue('49');

      await user.keyboard('{Shift>}');
      await user.click(cell(2, 2));
      await user.keyboard('{/Shift}');

      expect(address()).toBe('B2:C3');
      expect(cell(2, 2)).toHaveAttribute('aria-selected', 'true');
      expect(cell(2, 0)).toHaveAttribute('aria-selected', 'false');
      expect(screen.getAllByRole('rowheader')[1]).toHaveAttribute(
        'data-selected',
        'true',
      );
      // The active cell stays where the selection started.
      expect(formulaBar()).toHaveValue('49');
    });

    it('selects a range by dragging', () => {
      setup();
      fireEvent.pointerDown(cell(0, 0), { pointerType: 'mouse', button: 0 });
      fireEvent.pointerMove(cell(1, 1), { pointerType: 'mouse' });
      fireEvent.pointerMove(cell(1, 1), { pointerType: 'mouse' });
      fireEvent.pointerMove(cell(2, 2), { pointerType: 'mouse' });
      // Outside the cells does nothing.
      fireEvent.pointerMove(document.body, { pointerType: 'mouse' });
      fireEvent.pointerMove(document, { pointerType: 'mouse' });
      fireEvent.pointerUp(cell(2, 2), { pointerType: 'mouse' });

      expect(address()).toBe('A1:C3');

      // After the drag, moving does nothing.
      fireEvent.pointerMove(cell(3, 3), { pointerType: 'mouse' });

      expect(address()).toBe('A1:C3');
    });

    it('hides the fill handle while the user drags a selection', () => {
      setup();
      fireEvent.pointerDown(cell(0, 0), { pointerType: 'mouse', button: 0 });

      // The handle sits where the pointer goes, and would hide the cells.
      expect(screen.queryByTestId('spreadsheet-fill-handle')).toBeNull();

      fireEvent.pointerUp(document.body);

      expect(screen.getByTestId('spreadsheet-fill-handle')).toBeVisible();
    });

    it('drags from the clicked cell, not the active one', () => {
      setup();
      fireEvent.pointerDown(cell(2, 2), { pointerType: 'mouse', button: 0 });
      fireEvent.pointerMove(cell(3, 3), { pointerType: 'mouse' });
      fireEvent.pointerUp(document.body);

      expect(address()).toBe('C3:D4');
    });

    it('ignores other buttons and clicks outside the cells', () => {
      const { grid } = setup();
      fireEvent.pointerDown(cell(1, 1), { pointerType: 'mouse', button: 2 });
      fireEvent.pointerDown(grid, { pointerType: 'mouse', button: 0 });

      expect(address()).toBe('A1');
    });

    it('selects columns, rows and all from the headers', () => {
      setup({ rowCount: 10, columnCount: 5 });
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
        {
          pointerType: 'mouse',
          button: 0,
        },
      );
      fireEvent.pointerUp(document.body);

      expect(address()).toBe('A1:E10');
    });

    it('moves with the keyboard', async () => {
      const { user } = setup({ rowCount: 30, columnCount: 5 });
      await user.click(cell(0, 0));
      await user.keyboard('{ArrowDown}{ArrowRight}');

      expect(address()).toBe('B2');

      await user.keyboard('{ArrowUp}{ArrowLeft}{ArrowLeft}{ArrowUp}');

      expect(address()).toBe('A1');

      await user.keyboard('{Shift>}{ArrowDown}{ArrowRight}{/Shift}');

      expect(address()).toBe('A1:B2');

      await user.keyboard('{Escape}');

      expect(address()).toBe('A1');

      await user.keyboard('{Escape}');

      expect(address()).toBe('A1');

      await user.keyboard('{End}');

      expect(address()).toBe('E1');

      await user.keyboard('{Home}');

      expect(address()).toBe('A1');

      await user.keyboard('{Shift>}{End}{/Shift}');

      expect(address()).toBe('A1:E1');

      await user.keyboard('{Shift>}{Home}{/Shift}');

      expect(address()).toBe('A1');

      await user.keyboard('{Control>}{End}{/Control}');

      expect(address()).toBe('C4');

      await user.keyboard('{Control>}{Home}{/Control}');

      expect(address()).toBe('A1');

      // jsdom has no layout, so the grid is 600 pixels tall: 17 rows.
      await user.keyboard('{PageDown}');

      expect(address()).toBe('A18');

      await user.keyboard('{PageUp}{PageUp}');

      expect(address()).toBe('A1');

      await user.keyboard('{Control>}a{/Control}');

      expect(address()).toBe('A1:E30');
    });

    it('jumps to the edge of the data with Ctrl and an arrow', async () => {
      const { user } = setup({
        defaultValue: [[1], [2], [3], [], [], [6]],
        rowCount: 10,
        columnCount: 3,
      });
      await user.click(cell(0, 0));
      await user.keyboard('{Control>}{ArrowDown}{/Control}');

      expect(address()).toBe('A3');

      await user.keyboard('{Control>}{ArrowDown}{/Control}');

      expect(address()).toBe('A6');

      await user.keyboard('{Control>}{ArrowDown}{/Control}');

      expect(address()).toBe('A10');

      await user.keyboard('{Control>}{ArrowDown}{/Control}');

      expect(address()).toBe('A10');

      await user.keyboard('{Control>}{ArrowUp}{/Control}');

      expect(address()).toBe('A6');

      await user.keyboard('{Control>}{Shift>}{ArrowUp}{/Shift}{/Control}');

      expect(address()).toBe('A3:A6');

      await user.keyboard('{Control>}{ArrowRight}{/Control}');

      expect(address()).toBe('C6');
    });

    it('selects all without scrolling, so the active cell stays', async () => {
      const { user, grid } = setup({ defaultValue: [], rowCount: 100 });
      scrollable(grid);
      Object.defineProperty(grid, 'clientHeight', { value: 332 });
      await user.click(cell(2, 0));
      await user.keyboard('{Control>}a{/Control}');

      expect(address()).toBe('A1:Z100');
      expect(grid.scrollTop).toBe(0);
      expect(grid).toHaveAttribute('aria-activedescendant', cell(0, 0).id);
      // The corner has its name as text.
      expect(
        screen.getByRole('columnheader', { name: 'Select all' }),
      ).toHaveTextContent('Select all');
    });

    it('scrolls the active cell into view', async () => {
      const { user, grid } = setup({
        defaultValue: [],
        rowCount: 100,
        columnCount: 40,
      });
      scrollable(grid);
      Object.defineProperty(grid, 'clientHeight', { value: 332 });
      Object.defineProperty(grid, 'clientWidth', { value: 548 });
      await user.click(cell(0, 0));
      await user.keyboard('{Control>}{ArrowDown}{/Control}');

      // Row 100 ends at 3200 pixels. 300 pixels show below the header.
      expect(grid.scrollTop).toBe(3200 - 300);

      await user.keyboard('{Control>}{ArrowUp}{/Control}');

      expect(grid.scrollTop).toBe(0);

      await user.keyboard('{Control>}{ArrowRight}{/Control}');

      expect(grid.scrollLeft).toBe(4000 - 500);

      await user.keyboard('{Control>}{ArrowLeft}{/Control}');

      expect(grid.scrollLeft).toBe(0);
    });

    it('clamps the selection when the sheet gets smaller', () => {
      function Sheet({ rows }: { rows: number }) {
        return <Spreadsheet rowCount={rows} columnCount={3} />;
      }
      const { rerender } = render(<Sheet rows={10} />);
      fireEvent.pointerDown(cell(8, 2), { pointerType: 'mouse', button: 0 });
      fireEvent.pointerUp(document.body);
      rerender(<Sheet rows={5} />);

      expect(address()).toBe('C5');
    });

    it('selects with a tap on touch screens', () => {
      setup();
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
    });
  });

  describe('selection for screen readers', () => {
    it('says the selected range when it changes', async () => {
      const { user, grid } = setup();
      const status = announcement();

      // Nothing for one cell: the active cell is read by itself.
      expect(status).toBeEmptyDOMElement();

      await user.click(grid);
      await user.keyboard('{Shift>}{ArrowDown}{ArrowRight}{/Shift}');

      expect(status).toHaveTextContent('A1:B2 selected');

      await user.keyboard('{Shift>}{ArrowUp}{/Shift}');

      expect(status).toHaveTextContent('A1:B1 selected');

      await user.keyboard('{ArrowDown}');

      expect(status).toBeEmptyDOMElement();
    });

    it('says the range in the language of the locale', async () => {
      const user = userEvent.setup();
      render(
        <LocaleProvider locale="nb" texts={nbTexts}>
          <Spreadsheet statusBar={false} />
        </LocaleProvider>,
      );
      await user.click(screen.getByRole('grid'));
      await user.keyboard('{Shift>}{ArrowRight}{/Shift}');

      expect(announcement()).toHaveTextContent('A1:B1 merket');
    });
  });

  describe('editing', () => {
    it.each(['cell', 'formula', 'address'])(
      'keeps editing the %s after a canceled Enter',
      async (field) => {
        const { user, onChange } = setup({
          onKeyDownCapture: (event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
            }
          },
        });
        await user.click(cell(1, 0));
        if (field === 'cell') {
          await user.keyboard('B');
        } else {
          const input =
            field === 'formula'
              ? formulaBar()
              : screen.getByRole('textbox', { name: 'Cell address' });
          await user.clear(input);
          await user.keyboard('B2');
        }
        const editor = document.activeElement;

        await user.keyboard('{Enter}');

        expect(onChange).not.toHaveBeenCalled();
        expect(editor).toHaveFocus();
        expect(text(1, 0)).toBe('Coffee');
      },
    );

    it('names the cell editor with the address of the cell', async () => {
      const { user } = setup();
      await user.click(cell(1, 1));
      await user.keyboard('{Enter}');

      expect(cellEditor()).toHaveAccessibleName('Edit B2');
      expect(cellEditor()).toHaveFocus();
      // The formula bar is not in the cell, and keeps its name.
      expect(formulaBar()).toHaveAccessibleName('Cell content');
    });

    it('names the cell editor in the language of the locale', async () => {
      const user = userEvent.setup();
      render(
        <LocaleProvider locale="nb" texts={nbTexts}>
          <Spreadsheet />
        </LocaleProvider>,
      );
      await user.click(cell(2, 0));
      await user.keyboard('{F2}');

      expect(cellEditor()).toHaveAccessibleName('Rediger A3');
    });

    it('keeps the cell editor in a row and a cell of the grid', async () => {
      const { user } = setup();
      await user.click(cell(1, 1));
      await user.keyboard('{Enter}');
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
    });

    it('replaces the cell when the user types, and saves with Enter', async () => {
      const { user, onChange, grid } = setup();
      await user.click(cell(1, 1));
      await user.keyboard('5');

      expect(cellEditor()).toHaveFocus();
      expect(cellEditor()).toHaveValue('5');
      expect(formulaBar()).toHaveValue('5');
      expect(grid).not.toHaveAttribute('aria-activedescendant');

      await user.keyboard('5{Enter}');

      expect(cellEditor()).toBeNull();
      expect(grid).toHaveFocus();
      expect(text(1, 1)).toBe('55');
      expect(text(3, 1)).toBe('85');
      expect(address()).toBe('B3');
      expect(lastData(onChange)[1]).toEqual(['Coffee', 55, 2]);
    });

    it('moves with Tab, Shift+Tab and Shift+Enter', async () => {
      const { user } = setup();
      await user.click(cell(1, 1));
      await user.keyboard('1{Tab}');

      expect(address()).toBe('C2');

      await user.keyboard('2{Shift>}{Tab}{/Shift}');

      expect(address()).toBe('B2');

      await user.keyboard('3{Shift>}{Enter}{/Shift}');

      expect(address()).toBe('B1');
      expect(text(1, 1)).toBe('3');
      expect(text(1, 2)).toBe('2');
    });

    it('saves and moves with arrows after typing', async () => {
      const { user } = setup();
      await user.click(cell(1, 1));
      await user.keyboard('7{ArrowRight}');

      expect(text(1, 1)).toBe('7');
      expect(address()).toBe('C2');

      await user.keyboard('8{ArrowDown}9{ArrowLeft}1{ArrowUp}');

      expect(address()).toBe('B2');
      expect(text(2, 2)).toBe('9');
    });

    it('moves in the text with arrows after Enter, F2 or a double click', async () => {
      const { user } = setup();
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
    });

    it('cancels with Escape', async () => {
      const { user, onChange, grid } = setup();
      await user.click(cell(1, 1));
      await user.keyboard('123{Escape}');

      expect(cellEditor()).toBeNull();
      expect(grid).toHaveFocus();
      expect(text(1, 1)).toBe('49');
      expect(onChange).not.toHaveBeenCalled();
    });

    it('does not change the data when the text is the same', async () => {
      const { user, onChange } = setup();
      await user.click(cell(1, 1));
      await user.keyboard('{Enter}{Enter}');

      expect(onChange).not.toHaveBeenCalled();
      expect(address()).toBe('B3');
    });

    it('saves when the editor loses focus', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <>
          <Spreadsheet defaultValue={DATA} onChange={onChange} />
          <button type="button">Elsewhere</button>
        </>,
      );
      await user.click(cell(1, 1));
      await user.keyboard('42');
      await user.click(screen.getByRole('button', { name: 'Elsewhere' }));

      expect(text(1, 1)).toBe('42');
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    it('saves when the user clicks another cell', async () => {
      const { user } = setup();
      await user.click(cell(1, 1));
      await user.keyboard('42');
      await user.click(cell(2, 2));

      expect(text(1, 1)).toBe('42');
      expect(address()).toBe('C3');
    });

    it('adds the address of a clicked cell to a formula', async () => {
      const { user } = setup();
      await user.click(cell(1, 3));
      await user.keyboard('=');
      await user.click(cell(1, 1));

      expect(cellEditor()).toHaveValue('=B2');
      expect(cellEditor()).toHaveFocus();

      await user.keyboard(' * ');
      await user.click(cell(1, 2));

      expect(cellEditor()).toHaveValue('=B2 * C2');

      await user.keyboard('{Enter}');

      expect(text(1, 3)).toBe('98');
    });

    it('edits a cell with a tap on the active cell', () => {
      setup();
      fireEvent.pointerDown(cell(0, 0), { pointerType: 'touch', button: 0 });
      fireEvent.click(cell(0, 0));

      expect(cellEditor()).toHaveFocus();
      expect(cellEditor()).toHaveValue('Item');

      // A tap in the editor does nothing.
      fireEvent.pointerDown(cellEditor()!, { pointerType: 'touch', button: 0 });
      fireEvent.click(cellEditor()!);

      expect(cellEditor()).toHaveFocus();
    });

    it('does not edit after a double click on a header', async () => {
      const { user } = setup();
      await user.dblClick(screen.getAllByRole('columnheader')[1]);

      expect(cellEditor()).toBeNull();
    });

    it('keeps the edit going in the formula bar', async () => {
      const { user } = setup();
      await user.click(cell(1, 1));
      await user.keyboard('1');
      await user.click(formulaBar());

      expect(formulaBar()).toHaveFocus();

      await user.keyboard('2');

      expect(cellEditor()).toHaveValue('12');

      await user.click(cellEditor()!);
      await user.keyboard('3{Enter}');

      expect(text(1, 1)).toBe('123');
    });

    it('edits in the formula bar', async () => {
      const { user, grid } = setup();
      await user.click(cell(3, 1));

      expect(formulaBar()).toHaveValue('=SUM(B2:B3)');

      await user.click(formulaBar());

      expect(formulaBar()).toHaveFocus();

      await user.keyboard('{End}{ArrowLeft}{Backspace}2{Enter}');

      expect(grid).toHaveFocus();
      expect(text(3, 1)).toBe('49');
      expect(address()).toBe('B5');

      await user.click(cell(3, 1));
      await user.click(formulaBar());
      await user.clear(formulaBar());
      await user.keyboard('=1+1{Escape}');

      expect(grid).toHaveFocus();
      expect(text(3, 1)).toBe('49');

      await user.click(formulaBar());
      await user.clear(formulaBar());
      await user.keyboard('5');
      await user.click(cell(0, 0));

      expect(text(3, 1)).toBe('5');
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

    it('ignores keys with Alt or Meta, and keys from IME composition', async () => {
      const { user, grid } = setup();
      await user.click(cell(0, 0));
      await user.keyboard('{Meta>}k{/Meta}');

      expect(cellEditor()).toBeNull();

      await user.keyboard('{Control>}{Alt>}k{/Alt}{/Control}');

      // AltGr is Ctrl and Alt, so it types.
      expect(cellEditor()).toHaveValue('k');

      fireEvent.keyDown(cellEditor()!, { key: 'Enter', isComposing: true });
      fireEvent.keyDown(cellEditor()!, { key: 'Enter', keyCode: 229 });

      expect(cellEditor()).toHaveValue('k');

      await user.keyboard('{Escape}');
      fireEvent.keyDown(grid, { key: 'Unidentified' });

      expect(cellEditor()).toBeNull();
    });
  });

  describe('locked cells', () => {
    // Labels in column A and the totals in row 4.
    const locked = (row: number, col: number) => col === 0 || row === 3;

    it('marks locked cells and says so when the user tries to edit one', async () => {
      const { user, grid, onChange } = setup({ readOnly: locked });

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

      expect(announcement()).toBeEmptyDOMElement();
      expect(formulaBar()).not.toHaveAttribute('readonly');

      await user.keyboard('{ArrowLeft}');

      expect(announcement()).toBeEmptyDOMElement();

      await user.keyboard('{ArrowRight}');
      await user.keyboard('5{Enter}');

      expect(text(3, 1)).toBe('35');
      expect(onChange).toHaveBeenCalledTimes(1);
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

    it('keeps an undo or redo pending while any changed cell is locked', async () => {
      const { user, rerender, onChange } = setup();

      const lock = (column: number) =>
        rerender(
          <Spreadsheet
            defaultValue={DATA}
            onChange={onChange}
            readOnly={(_, col) => col === column}
          />,
        );

      await user.click(cell(1, 1));
      clipboard('paste', '4\t5');

      lock(2);
      await user.keyboard('{Control>}z{/Control}');

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(text(1, 1)).toBe('4');
      expect(text(1, 2)).toBe('5');
      expect(announcement()).toHaveTextContent('C2 is read only');

      lock(0);

      expect(announcement()).toHaveTextContent('B2:C2 selected');

      await user.keyboard('{Control>}zy{/Control}');

      expect(announcement()).toHaveTextContent('B2:C2 selected');

      await user.keyboard('{Control>}z{/Control}');

      expect(lastData(onChange)).toBe(DATA);

      lock(1);
      await user.keyboard('{Control>}y{/Control}');

      expect(onChange).toHaveBeenCalledTimes(4);
      expect(text(1, 1)).toBe('49');
      expect(announcement()).toHaveTextContent('B2 is read only');

      lock(0);
      await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');

      expect(lastData(onChange)[1]).toEqual(['Coffee', 4, 5]);
      expect(announcement()).toHaveTextContent('B2:C2 selected');
    });

    it('ignores empty padding when undoing an edit past a locked column', async () => {
      const { user, onChange } = setup({ readOnly: locked });
      await user.click(cell(5, 1));
      await user.keyboard('4{Enter}{Control>}z{/Control}');

      expect(lastData(onChange)).toBe(DATA);
    });

    it('ends an edit when its cell gets locked', async () => {
      const { user, rerender } = setup();
      await user.click(cell(1, 1));
      await user.keyboard('{F2}');

      expect(cellEditor()).not.toBeNull();

      // A new function with the same rule keeps the edit going.
      rerender(<Spreadsheet defaultValue={DATA} readOnly={(row) => row > 5} />);

      expect(cellEditor()).not.toBeNull();

      rerender(<Spreadsheet defaultValue={DATA} readOnly={locked} />);
      rerender(
        <Spreadsheet defaultValue={DATA} readOnly={(row) => row === 1} />,
      );

      expect(cellEditor()).toBeNull();
    });
  });

  describe('changes to the selection', () => {
    it('clears the selected cells with Delete and Backspace', async () => {
      const { user, onChange } = setup();
      await user.click(cell(1, 1));
      await user.keyboard('{Shift>}{ArrowDown}{ArrowRight}{/Shift}{Delete}');

      expect(text(1, 1)).toBe('');
      expect(text(2, 2)).toBe('');
      expect(text(3, 1)).toBe('0');
      expect(lastData(onChange)[1]).toEqual(['Coffee', '', '']);

      await user.click(cell(0, 0));
      await user.keyboard('{Backspace}');

      expect(text(0, 0)).toBe('');
    });

    it('undoes and redoes changes', async () => {
      const { user } = setup();
      await user.click(cell(1, 1));
      await user.keyboard('1{Enter}2{Enter}');

      expect(text(1, 1)).toBe('1');
      expect(text(2, 1)).toBe('2');

      await user.keyboard('{Control>}z{/Control}');

      expect(text(2, 1)).toBe('30');
      expect(address()).toBe('B3');

      await user.keyboard('{Control>}z{/Control}');

      expect(text(1, 1)).toBe('49');
      expect(address()).toBe('B2');

      await user.keyboard('{Control>}z{/Control}');

      expect(text(1, 1)).toBe('49');

      await user.keyboard('{Control>}y{/Control}');

      expect(text(1, 1)).toBe('1');

      await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');

      expect(text(2, 1)).toBe('2');

      await user.keyboard('{Control>}y{/Control}');

      expect(text(2, 1)).toBe('2');
    });

    it('keeps the last 100 changes', () => {
      // fireEvent, since 300 keys with userEvent are slow.
      // A small sheet renders fast.
      const { grid } = setup({
        defaultValue: [[0]],
        rowCount: 1,
        columnCount: 1,
      });

      for (let i = 1; i <= 102; i++) {
        fireEvent.keyDown(grid, { key: String(i % 10) });
        fireEvent.keyDown(cellEditor()!, { key: 'ArrowUp' });
      }

      expect(text(0, 0)).toBe('2');

      for (let i = 0; i < 110; i++) {
        fireEvent.keyDown(grid, { key: 'z', ctrlKey: true });
      }

      // The first two changes are gone, so the value after them is left.
      expect(text(0, 0)).toBe('2');

      fireEvent.keyDown(grid, { key: 'y', ctrlKey: true });

      expect(text(0, 0)).toBe('3');
    });

    it('starts a new redo list after a change', async () => {
      const { user } = setup();
      await user.click(cell(1, 1));
      await user.keyboard('1{ArrowUp}{Control>}z{/Control}2{ArrowUp}');
      await user.keyboard('{Control>}y{/Control}');

      expect(text(1, 1)).toBe('2');
    });

    it('fills down with Ctrl+D, and moves the formulas', async () => {
      const { user } = setup({
        defaultValue: [
          [1, '=A1*2'],
          [2, ''],
          [3, ''],
        ],
      });
      await user.click(cell(0, 1));
      await user.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}');
      await user.keyboard('{Control>}d{/Control}');

      expect(text(1, 1)).toBe('4');
      expect(text(2, 1)).toBe('6');

      // One cell fills from the cell above.
      await user.click(cell(3, 1));
      await user.keyboard('{Control>}d{/Control}');

      expect(text(3, 1)).toBe('0');

      await user.click(cell(3, 1));
      await user.keyboard('{F2}');

      expect(cellEditor()).toHaveValue('=A4*2');

      await user.keyboard('{Escape}');

      // The first row has nothing above.
      await user.click(cell(0, 0));
      await user.keyboard('{Control>}d{/Control}');

      expect(text(0, 0)).toBe('1');
    });

    it('fills by dragging the fill handle', () => {
      const { onChange } = setup({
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
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    it('fills up, left and right', () => {
      setup({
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
    it.each(['copy', 'cut', 'paste'] as const)(
      'leaves the clipboard and cells alone after a cancelled %s',
      async (type) => {
        const cancel = (event: React.ClipboardEvent) => event.preventDefault();
        const { user, onChange } = setup({
          onCopyCapture: cancel,
          onCutCapture: cancel,
          onPasteCapture: cancel,
        });
        await user.click(cell(1, 0));

        const contents = clipboard(type, 'Other text');

        expect(text(1, 0)).toBe('Coffee');
        expect(onChange).not.toHaveBeenCalled();

        if (type !== 'paste') {
          expect(contents).toBe('Other text');
          expect(copiedData).toEqual({ 'text/plain': 'Other text' });
        }
      },
    );

    it.each(['body', 'formula bar'])(
      'lets the grid cancel a paste to the %s and accepts the next one once',
      async (where) => {
        const capture = vi.fn((event: React.ClipboardEvent) => {
          if (event.clipboardData.getData('text/plain') === 'Blocked') {
            event.preventDefault();
          }
        });
        const { user, onChange } = setup({ onPasteCapture: capture });
        const target = where === 'body' ? document.body : formulaBar();

        await user.click(cell(1, 0));

        clipboard('paste', 'Blocked', target);

        expect(capture).toHaveBeenCalledOnce();
        expect(onChange).not.toHaveBeenCalled();
        expect(text(1, 0)).toBe('Coffee');

        clipboard('paste', 'Allowed', target);

        expect(capture).toHaveBeenCalledTimes(2);
        expect(onChange).toHaveBeenCalledOnce();
        expect(text(1, 0)).toBe('Allowed');
      },
    );

    it.each(['body', 'sibling'])(
      'handles a paste to the %s without sending another paste to the page',
      async (where) => {
        const user = userEvent.setup();
        const pageCapture = vi.fn();
        const documentCapture = vi.fn();
        const bubble = vi.fn();
        const capture = vi.fn((event: React.ClipboardEvent) => {
          event.persist();
          if (event.clipboardData.getData('text/plain') === 'Blocked') {
            event.preventDefault();
          }
        });
        const onChange = vi.fn();
        document.addEventListener('paste', documentCapture, true);
        onTestFinished(() => {
          document.removeEventListener('paste', documentCapture, true);
        });

        render(
          <div onPasteCapture={pageCapture}>
            <input aria-label="Other" />
            <Spreadsheet
              defaultValue={DATA}
              onChange={onChange}
              onPasteCapture={capture}
              onPaste={bubble}
            />
          </div>,
        );
        const target =
          where === 'body' ? document.body : screen.getByLabelText('Other');

        await user.click(cell(1, 0));
        clipboard('paste', 'Blocked', target);

        expect(documentCapture).toHaveBeenCalledOnce();
        expect(pageCapture).toHaveBeenCalledTimes(where === 'body' ? 0 : 1);
        expect(capture).toHaveBeenCalledOnce();

        const event = capture.mock.calls[0][0];

        expect(event.nativeEvent).toBe(documentCapture.mock.calls[0][0]);
        expect(event.clipboardData).toBe(event.nativeEvent.clipboardData);
        expect(event.target).toBe(screen.getByRole('grid'));
        expect(event.isDefaultPrevented()).toBe(true);
        expect(bubble).toHaveBeenCalledOnce();
        expect(onChange).not.toHaveBeenCalled();
        expect(text(1, 0)).toBe('Coffee');

        clipboard('paste', 'Allowed', target);

        expect(documentCapture).toHaveBeenCalledTimes(2);
        expect(pageCapture).toHaveBeenCalledTimes(where === 'body' ? 0 : 2);
        expect(capture).toHaveBeenCalledTimes(2);
        expect(bubble).toHaveBeenCalledTimes(2);
        expect(onChange).toHaveBeenCalledOnce();
        expect(text(1, 0)).toBe('Allowed');
      },
    );

    it('stops a body paste at the sheet when capture stops propagation', async () => {
      const bubble = vi.fn();
      const { user, onChange } = setup({
        onPasteCapture: (event) => event.stopPropagation(),
        onPaste: bubble,
      });

      await user.click(cell(1, 0));
      clipboard('paste', 'Blocked', document.body);

      expect(onChange).not.toHaveBeenCalled();
      expect(bubble).not.toHaveBeenCalled();
    });

    it('ignores a cancelled paste sent to the body', async () => {
      const { user, onChange } = setup();
      await user.click(cell(1, 0));
      document.body.addEventListener(
        'paste',
        (event) => event.preventDefault(),
        {
          once: true,
        },
      );

      clipboard('paste', 'Other text', document.body);

      expect(text(1, 0)).toBe('Coffee');
      expect(onChange).not.toHaveBeenCalled();
    });

    it('copies the values as tab separated text', async () => {
      const { user } = setup();
      await user.click(cell(2, 0));
      await user.keyboard('{Shift>}{ArrowDown}{ArrowRight}{/Shift}');

      expect(clipboard('copy')).toBe('Tea\t30\nTotal\t79');
    });

    it('cancels beforecut and beforecopy, so Safari allows cut and copy', () => {
      const { grid } = setup();
      const fire = (type: string, target: Element) => {
        const event = new Event(type, { bubbles: true, cancelable: true });
        target.dispatchEvent(event);
        return event.defaultPrevented;
      };

      expect(fire('beforecut', grid)).toBe(true);
      expect(fire('beforecopy', grid)).toBe(true);
      // In the editor, the browser decides.
      expect(fire('beforecopy', cell(0, 0))).toBe(false);
    });

    it('keeps a selection the user made on the page when copying', () => {
      setup();
      const outside = document.createElement('p');
      outside.textContent = 'Some text';
      document.body.append(outside);
      fireEvent.pointerDown(cell(1, 0), { pointerType: 'mouse', button: 0 });
      fireEvent.pointerUp(document.body);
      window.getSelection()!.selectAllChildren(outside);
      clipboard('copy', '', screen.getByRole('grid'));

      expect(window.getSelection()!.anchorNode).toBe(outside);

      outside.remove();
    });

    it('selects a hidden text on Ctrl+C, so Safari sends a copy event', async () => {
      const { user, onChange, grid } = setup();
      await user.click(cell(1, 0));
      await user.keyboard('{Control>}c{/Control}');
      const selected = window.getSelection()!.anchorNode!;

      expect(grid.contains(selected)).toBe(true);
      expect(clipboard('copy', '', selected as Element)).toBe('Coffee');
      expect(window.getSelection()!.rangeCount).toBe(0);

      // Ctrl+X clears nothing until the cut event has put the cells on the
      // clipboard.
      fireEvent.keyDown(grid, { key: 'x', ctrlKey: true });

      expect(text(1, 0)).toBe('Coffee');
      expect(clipboard('cut')).toBe('Coffee');
      expect(text(1, 0)).toBe('');
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    it('pastes text that looks like a copy from the sheet as text', async () => {
      const { user } = setup({ defaultValue: [[7, '=A1']] });
      await user.click(cell(0, 1));

      expect(clipboard('copy')).toBe('7');

      await user.click(cell(0, 2));
      // From another app: only the text.
      clipboard('paste', '7');
      await user.keyboard('{F2}');

      expect(cellEditor()).toHaveValue('7');
    });

    it('copies a whole column up to the end of the data', () => {
      setup();
      fireEvent.pointerDown(screen.getAllByRole('columnheader')[1], {
        pointerType: 'mouse',
        button: 0,
      });
      fireEvent.pointerUp(document.body);

      expect(clipboard('copy')).toBe('Item\nCoffee\nTea\nTotal');
    });

    it('copies a whole row up to the end of the data', () => {
      setup();
      fireEvent.pointerDown(screen.getAllByRole('rowheader')[1], {
        pointerType: 'mouse',
        button: 0,
      });
      fireEvent.pointerUp(document.body);

      expect(clipboard('copy')).toBe('Coffee\t49\t2');
    });

    it('pastes text from other apps', async () => {
      const { user, onChange } = setup();
      await user.click(cell(5, 0));
      await user.paste('a\tb\r\n"x\ty"\t2\n');

      expect(text(5, 0)).toBe('a');
      expect(text(5, 1)).toBe('b');
      expect(text(6, 0)).toBe('x\ty');
      expect(text(6, 1)).toBe('2');
      expect(address()).toBe('A6:B7');
      expect(lastData(onChange)[6]).toEqual(['x\ty', 2]);
    });

    // Firefox, when no text on the page is selected.
    it('pastes when the browser sends the paste to the body', async () => {
      const { user, onChange } = setup();
      clipboard('paste', 'x', document.body);

      expect(onChange).not.toHaveBeenCalled();

      await user.click(cell(5, 0));
      clipboard('paste', 'a\tb', document.body);

      expect(text(5, 0)).toBe('a');
      expect(text(5, 1)).toBe('b');
      expect(onChange).toHaveBeenCalledTimes(1);

      // A paste in the grid is not done twice.
      clipboard('paste', 'c');

      expect(text(5, 0)).toBe('c');
      expect(onChange).toHaveBeenCalledTimes(2);
    });

    it('pastes rows of different lengths', async () => {
      const { user } = setup();
      await user.click(cell(5, 0));
      await user.paste('a\nb\tc');

      expect(text(5, 1)).toBe('');
      expect(text(6, 1)).toBe('c');
    });

    it('ignores an empty paste', async () => {
      const { user, onChange } = setup();
      await user.click(cell(0, 0));
      await user.paste('');

      expect(onChange).not.toHaveBeenCalled();
    });

    it('keeps the formulas when copied inside the sheet, and moves them', async () => {
      const { user } = setup();
      await user.click(cell(3, 1));
      clipboard('copy');
      await user.click(cell(3, 2));
      clipboard('paste', copiedData);

      expect(text(3, 2)).toBe('5');

      await user.keyboard('{F2}');

      expect(cellEditor()).toHaveValue('=SUM(C2:C3)');
    });

    it('puts a table on the clipboard for apps that paste HTML', async () => {
      const { user } = setup();
      await user.click(cell(1, 0));
      await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
      clipboard('copy');

      expect(copiedData['text/html']).toBe(
        `<table data-devmoods-spreadsheet="${copiedData[CLIP_TYPE_FOR_TEST]}">` +
          '<tr><td>Coffee</td><td>49</td></tr></table>',
      );
    });

    it('keeps the formulas when the browser drops our own type but keeps the HTML', async () => {
      const { user } = setup();
      await user.click(cell(3, 1));
      clipboard('copy');
      const { [CLIP_TYPE_FOR_TEST]: _, ...textAndHtml } = copiedData;
      await user.click(cell(3, 2));
      clipboard('paste', textAndHtml);
      await user.keyboard('{F2}');

      expect(cellEditor()).toHaveValue('=SUM(C2:C3)');
    });

    it('keeps the formulas from the HTML when Windows changed the line ends', async () => {
      const { user } = setup();
      await user.click(cell(2, 1));
      await user.keyboard('{Shift>}{ArrowDown}{/Shift}');
      const copied = clipboard('copy');
      const { [CLIP_TYPE_FOR_TEST]: _, ...textAndHtml } = copiedData;
      await user.click(cell(2, 2));
      clipboard('paste', {
        ...textAndHtml,
        'text/plain': copied.replace(/\n/g, '\r\n'),
      });
      await user.click(cell(3, 2));
      await user.keyboard('{F2}');

      expect(cellEditor()).toHaveValue('=SUM(C2:C3)');
    });

    it('pastes the text when the HTML with our id came back changed', async () => {
      const { user } = setup();
      await user.click(cell(3, 1));
      clipboard('copy');
      // The table went through an editor that kept the id, and the user
      // changed the text there.
      await user.click(cell(3, 2));
      clipboard('paste', {
        'text/html': copiedData['text/html'],
        'text/plain': 'other',
      });
      await user.keyboard('{F2}');

      expect(cellEditor()).toHaveValue('other');
    });

    it('reads a formula in text from other apps like typed text', async () => {
      const { user } = setup();
      await user.click(cell(4, 0));
      clipboard('paste', '=1+2');

      expect(text(4, 0)).toBe('3');

      await user.keyboard('{F2}');

      expect(cellEditor()).toHaveValue('=1+2');
    });

    it('pastes the values of an older copy, also from the HTML', async () => {
      const { user } = setup();
      await user.click(cell(3, 1));
      clipboard('copy');
      const { [CLIP_TYPE_FOR_TEST]: _, ...older } = copiedData;
      await user.click(cell(1, 0));
      clipboard('copy');
      await user.click(cell(3, 2));
      clipboard('paste', older);
      await user.keyboard('{F2}');

      expect(cellEditor()).toHaveValue('79');
    });

    it('fills the selection with copies when it fits', async () => {
      const { user } = setup({ defaultValue: [['a', 'b']] });
      await user.click(cell(0, 0));
      await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
      const copied = clipboard('copy');
      await user.click(cell(1, 0));
      await user.keyboard(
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
      await user.click(cell(4, 0));
      await user.keyboard('{Shift>}{ArrowRight}{ArrowRight}{/Shift}');
      clipboard('paste', copiedData);

      expect(address()).toBe('A5:B5');
      expect(text(4, 2)).toBe('');
    });

    it('grows the sheet to fit a paste', async () => {
      const { user, onChange } = setup({ defaultValue: [] });
      await user.click(screen.getByRole('textbox', { name: 'Cell address' }));
      await user.keyboard('Z100{Enter}');
      const rows = Array.from({ length: 100_000 }, (_, i) => `${i}\t${i}`);
      clipboard('paste', rows.join('\n'));
      const data = lastData(onChange);

      expect(data).toHaveLength(100_099);
      expect(data[100_098]).toHaveLength(27);
      expect(data[100_098]?.[26]).toBe(99999);
      expect(screen.getByRole('grid')).toHaveAttribute(
        'aria-rowcount',
        '100120',
      );
      expect(address()).toBe('Z100:AA100099');
    });

    it('pastes no more columns than the sheet can have', async () => {
      const { user, onChange } = setup({
        defaultValue: [],
        rowCount: 5,
      });
      await user.click(cell(0, 0));
      clipboard('paste', Array(20_000).fill('x').join('\t'));

      expect(lastData(onChange)[0]).toHaveLength(16_384);
    });

    it('stops a paste at the edge of the sheet', async () => {
      const { user } = setup({ rowCount: 3, columnCount: 2 });
      await user.click(cell(2, 1));
      await user.paste('1\t2\n3\t4');

      expect(address()).toBe('B3');
      expect(text(2, 1)).toBe('1');
    });

    it('cuts: copies and clears, and pastes without moving formulas', async () => {
      const { user } = setup();
      await user.click(cell(3, 1));
      const copied = clipboard('cut');

      expect(text(3, 1)).toBe('');
      expect(copied).toBe('79');

      await user.click(cell(5, 1));
      clipboard('paste', copiedData);
      await user.keyboard('{F2}');

      expect(cellEditor()).toHaveValue('=SUM(B2:B3)');
    });

    it('copies but does not cut or paste when read only', async () => {
      const { user, onChange } = setup({ readOnly: true });
      await user.click(cell(0, 0));

      expect(clipboard('cut')).toBe('Item');
      expect(text(0, 0)).toBe('Item');

      clipboard('paste', 'x');

      expect(text(0, 0)).toBe('Item');
      expect(onChange).not.toHaveBeenCalled();
    });

    it('leaves copy and paste in the editor to the browser', async () => {
      const { user } = setup();
      await user.click(cell(0, 0));
      await user.keyboard('{F2}');
      await user.paste('pasted');

      expect(cellEditor()).toHaveValue('Itempasted');
      expect(clipboard('copy')).toBe('');
      expect(clipboard('cut')).toBe('');

      await user.keyboard('{Enter}');

      expect(text(0, 0)).toBe('Itempasted');
    });
  });

  it('does not take formulas from a copy in another tab', async () => {
    // Each tab loads the module anew. Both count their copies from 1.
    vi.resetModules();
    const other = await import('./Spreadsheet');
    const user = userEvent.setup();
    render(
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

    expect(second[CLIP_TYPE_FOR_TEST]).not.toBe(fromThere[CLIP_TYPE_FOR_TEST]);

    await user.click(here.querySelector('[data-row="0"] [data-col="2"]')!);
    clipboard('paste', second);

    expect(
      here.querySelector('[data-row="0"] [data-col="2"]'),
    ).toHaveTextContent('beta');
  });

  it('keeps formulas when copied from one sheet to another', async () => {
    const user = userEvent.setup();
    render(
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
  });

  it('keeps rows and columns at a size that can be used', () => {
    setup({ rowHeight: 0, columnWidth: 0, columns: [{ width: -5 }] });

    expect(screen.getAllByRole('columnheader')[1]).toHaveStyle({
      width: '24px',
    });
    expect(screen.getAllByRole('row')[1]).toHaveStyle({ height: '16px' });
  });

  describe('changes from outside while the user works', () => {
    const OTHER: SpreadsheetData = [['other', 'file']];

    it('stops a fill when the parent gives other data', () => {
      const onChange = vi.fn();
      const { rerender } = render(
        <Spreadsheet value={[['a'], ['b']]} onChange={onChange} />,
      );
      fireEvent.pointerDown(screen.getByTestId('spreadsheet-fill-handle'), {
        pointerType: 'mouse',
        button: 0,
        pointerId: 1,
      });
      fireEvent.pointerMove(cell(2, 0), { pointerType: 'mouse', pointerId: 1 });
      rerender(<Spreadsheet value={OTHER} onChange={onChange} />);

      expect(document.querySelector('[class*=fillPreview]')).toBeNull();

      fireEvent.pointerUp(document.body, { pointerId: 1 });

      expect(onChange).not.toHaveBeenCalled();
      expect(text(0, 0)).toBe('other');
    });

    it('stops a fill when the sheet turns read only or unmounts', () => {
      const onChange = vi.fn();
      const { rerender, unmount } = render(
        <Spreadsheet defaultValue={[['a']]} onChange={onChange} />,
      );
      fireEvent.pointerDown(screen.getByTestId('spreadsheet-fill-handle'), {
        pointerType: 'mouse',
        button: 0,
        pointerId: 1,
      });
      fireEvent.pointerMove(cell(2, 0), { pointerType: 'mouse', pointerId: 1 });
      rerender(
        <Spreadsheet defaultValue={[['a']]} onChange={onChange} readOnly />,
      );
      fireEvent.pointerUp(document.body, { pointerId: 1 });

      expect(onChange).not.toHaveBeenCalled();

      rerender(<Spreadsheet defaultValue={[['a']]} onChange={onChange} />);
      fireEvent.pointerDown(screen.getByTestId('spreadsheet-fill-handle'), {
        pointerType: 'mouse',
        button: 0,
        pointerId: 1,
      });
      unmount();
      fireEvent.pointerUp(document.body, { pointerId: 1 });

      expect(onChange).not.toHaveBeenCalled();
    });

    it('goes on with a fill when the parent renders with a new readOnly function', () => {
      const onChange = vi.fn();
      const sheet = (readOnly: (row: number, col: number) => boolean) => (
        <Spreadsheet
          defaultValue={[['a', 'label']]}
          readOnly={readOnly}
          onChange={onChange}
        />
      );
      const { rerender } = render(sheet((row, col) => col === 1));
      fireEvent.pointerDown(screen.getByTestId('spreadsheet-fill-handle'), {
        pointerType: 'mouse',
        button: 0,
        pointerId: 1,
      });
      fireEvent.pointerMove(cell(2, 0), { pointerType: 'mouse', pointerId: 1 });
      // The same rule in a new function, like an inline prop.
      rerender(sheet((row, col) => col === 1));

      expect(document.querySelector('[class*=fillPreview]')).not.toBeNull();

      // The lock that holds when the drag ends is the one used.
      rerender(sheet((row, col) => col === 1 || row === 2));
      fireEvent.pointerUp(document.body, { pointerId: 1 });

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(lastData(onChange)).toEqual([['a', 'label'], ['a']]);
    });

    it('follows only the pointer that started the fill', () => {
      const { onChange } = setup({ defaultValue: [['a']] });
      fireEvent.pointerDown(screen.getByTestId('spreadsheet-fill-handle'), {
        pointerType: 'touch',
        button: 0,
        pointerId: 1,
      });
      fireEvent.pointerMove(cell(2, 0), { pointerType: 'touch', pointerId: 2 });
      fireEvent.pointerCancel(document.body, { pointerId: 2 });
      fireEvent.pointerUp(document.body, { pointerId: 2 });

      expect(document.querySelector('[class*=fillPreview]')).toBeNull();

      fireEvent.pointerMove(cell(2, 0), {
        pointerType: 'touch',
        pointerId: 1,
        clientY: 64,
      });

      expect(document.querySelector('[class*=fillPreview]')).not.toBeNull();

      fireEvent.pointerUp(document.body, { pointerId: 1 });

      expect(lastData(onChange)).toEqual([['a'], ['a'], ['a']]);
    });

    it('closes an edit when the parent gives other data', async () => {
      const onChange = vi.fn();
      const user = userEvent.setup();
      const { rerender } = render(
        <Spreadsheet value={[['a']]} onChange={onChange} />,
      );
      await user.click(cell(0, 0));
      await user.keyboard('draft');
      rerender(<Spreadsheet value={OTHER} onChange={onChange} />);

      expect(cellEditor()).toBeNull();

      await user.keyboard('{Enter}');

      expect(onChange).not.toHaveBeenCalled();
      expect(text(0, 0)).toBe('other');
    });

    it('keeps an edit when the parent gives a new array with the same cell', async () => {
      const onChange = vi.fn();
      const user = userEvent.setup();
      const { rerender } = render(
        <Spreadsheet value={[['a', 'b']]} onChange={onChange} />,
      );
      await user.click(cell(0, 0));
      await user.keyboard('draft');
      // A copy, and a change in another cell.
      rerender(<Spreadsheet value={[['a', 'changed']]} onChange={onChange} />);

      expect(cellEditor()).toHaveValue('draft');

      await user.keyboard('{Enter}');

      expect(lastData(onChange)).toEqual([['draft', 'changed']]);
    });

    it('closes an edit when the sheet turns read only', async () => {
      const onChange = vi.fn();
      const user = userEvent.setup();
      const { rerender } = render(
        <Spreadsheet value={[['a']]} onChange={onChange} />,
      );
      await user.click(cell(0, 0));
      await user.keyboard('draft');
      const bar = formulaBar();
      rerender(<Spreadsheet value={[['a']]} onChange={onChange} readOnly />);

      expect(cellEditor()).toBeNull();

      // A blur of a field that was open does not save either.
      fireEvent.blur(bar);
      await user.keyboard('{Enter}');

      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('a sheet that gets smaller during work', () => {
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
    const onSizedChange = vi.fn();

    beforeEach(() => onSizedChange.mockClear());

    it('closes an edit of a cell that is gone', async () => {
      const user = userEvent.setup();
      const { rerender } = render(<Sized size={2} />);
      await user.click(cell(1, 1));
      await user.keyboard('draft');
      rerender(<Sized size={1} />);

      expect(cellEditor()).toBeNull();

      await user.keyboard('{Enter}');
      fireEvent.blur(formulaBar());

      expect(onSizedChange).not.toHaveBeenCalled();
    });

    it('closes an edit of a column that is gone', async () => {
      const user = userEvent.setup();
      const { rerender } = render(<Sized size={2} />);
      await user.click(cell(0, 1));
      await user.keyboard('draft');
      rerender(<Sized size={1} />);

      expect(cellEditor()).toBeNull();

      await user.keyboard('{Enter}');

      expect(onSizedChange).not.toHaveBeenCalled();
    });

    it('stops a fill', () => {
      const { rerender } = render(<Sized size={3} />);
      fireEvent.pointerDown(screen.getByTestId('spreadsheet-fill-handle'), {
        pointerType: 'mouse',
        button: 0,
        pointerId: 1,
      });
      fireEvent.pointerMove(cell(2, 0), { pointerType: 'mouse', pointerId: 1 });
      rerender(<Sized size={2} />);
      fireEvent.pointerUp(document.body, { pointerId: 1 });

      expect(onSizedChange).not.toHaveBeenCalled();
    });
  });

  it('selects a range by dragging from a cell while an edit is open', async () => {
    const { user, onChange } = setup();
    await user.click(cell(0, 0));
    await user.keyboard('changed');
    // The click saves the edit, and the drag goes on.
    fireEvent.pointerDown(cell(1, 1), { pointerType: 'mouse', button: 0 });

    expect(onChange).toHaveBeenCalledTimes(1);

    fireEvent.pointerMove(cell(2, 2), { pointerType: 'mouse' });
    fireEvent.pointerUp(document.body);

    expect(address()).toBe('B2:C3');
    expect(text(0, 0)).toBe('changed');
  });

  it('takes typing in the formula bar after the parent gave another file', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <Spreadsheet value={[['a']]} onChange={onChange} />,
    );
    await user.click(cell(0, 0));
    await user.click(formulaBar());
    await user.keyboard('{Control>}{End}{/Control}-draft');
    rerender(<Spreadsheet value={[['other']]} onChange={onChange} />);

    expect(formulaBar()).toHaveFocus();
    expect(formulaBar()).toHaveValue('other');

    await user.keyboard('{Control>}{End}{/Control}!{Enter}');

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(lastData(onChange)).toEqual([['other!']]);
  });

  describe('cells with line breaks', () => {
    it('keeps the line breaks when edited in the cell', async () => {
      const { user, onChange } = setup({ defaultValue: [] });
      await user.click(cell(0, 0));
      clipboard('paste', '"one\ntwo"');
      await user.keyboard('{F2}!{Enter}');

      expect(lastData(onChange)[0]).toEqual(['one\ntwo!']);
    });

    it('keeps the line breaks when edited in the formula bar', async () => {
      const { user, onChange } = setup({ defaultValue: [['one\ntwo']] });
      await user.click(cell(0, 0));
      await user.click(formulaBar());
      await user.keyboard('{Control>}{End}{/Control}!{Enter}');

      expect(lastData(onChange)[0]).toEqual(['one\ntwo!']);
    });

    it('makes the editors taller for more lines', async () => {
      const { user } = setup({ defaultValue: [['one\ntwo\nthree']] });
      await user.click(cell(0, 0));

      expect(formulaBar()).toHaveAttribute('rows', '3');

      await user.keyboard('{F2}');

      // Three lines of 28 pixels and the border.
      expect(cellEditor()).toHaveStyle({ height: '88px' });

      await user.keyboard('{Escape}');
      await user.click(cell(1, 0));

      expect(formulaBar()).toHaveAttribute('rows', '1');
    });

    it('adds a line break with Alt+Enter', async () => {
      const { user, onChange } = setup({ defaultValue: [] });
      await user.click(cell(0, 0));
      await user.keyboard('a{Alt>}{Enter}{/Alt}b{Enter}');

      expect(lastData(onChange)[0]).toEqual(['a\nb']);
    });
  });

  it('pastes a ragged table into a small sheet without filling out every row', async () => {
    const { user, onChange } = setup({
      defaultValue: [
        ['x', 'x'],
        ['x', 'x'],
      ],
      rowCount: 2,
      columnCount: 2,
    });
    await user.click(cell(0, 0));
    const wide = Array.from({ length: 200 }, (_, i) => `w${i}`).join('\t');
    const rows = [wide, ...Array.from({ length: 199 }, (_, i) => `s${i}`)];
    clipboard('paste', rows.join('\n'));

    // The second row had one field. The missing one clears the cell.
    expect(lastData(onChange)).toEqual([
      ['w0', 'w1'],
      ['s0', ''],
    ]);
  });

  it('keeps empty cells at the end of a range picked with the keyboard', async () => {
    const { user } = setup({
      defaultValue: [[5]],
      rowCount: 2,
      columnCount: 2,
    });
    await user.click(cell(0, 0));
    await user.keyboard('{Shift>}{ArrowRight}{ArrowDown}{/Shift}');

    expect(clipboard('copy')).toBe('5\t\n\t');

    // The same cells picked with the corner stop at the end of the data.
    fireEvent.pointerDown(
      screen.getByRole('columnheader', { name: 'Select all' }),
      {
        pointerType: 'mouse',
        button: 0,
      },
    );
    fireEvent.pointerUp(document.body);

    expect(clipboard('copy')).toBe('5');

    // And with Ctrl+A.
    await user.click(cell(0, 0));
    await user.keyboard('{Control>}a{/Control}');

    expect(clipboard('copy')).toBe('5');
  });

  it('keeps the size of a copied range with empty cells at the end', async () => {
    const { user } = setup({ defaultValue: [[5]] });
    await user.click(cell(0, 0));
    await user.keyboard('{Shift>}{ArrowRight}{ArrowDown}{/Shift}');

    expect(clipboard('copy')).toBe('5\t\n\t');

    await user.click(cell(4, 0));
    clipboard('paste', '1\t1\n1\t1');
    await user.click(cell(4, 0));
    await user.keyboard('{Shift>}{ArrowRight}{ArrowDown}{/Shift}');
    clipboard('paste', copiedData);

    expect([text(4, 0), text(4, 1), text(5, 0), text(5, 1)]).toEqual([
      '5',
      '',
      '',
      '',
    ]);
  });

  it('lets Tab and Shift+Tab move through the page from the formula bar', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <Spreadsheet defaultValue={DATA} />
        <button type="button">After</button>
      </>,
    );
    const grid = screen.getByRole('grid');
    const nameBox = screen.getByRole('textbox', { name: 'Cell address' });
    await user.click(screen.getByRole('button', { name: 'Before' }));
    await user.tab();

    expect(nameBox).toHaveFocus();

    await user.tab();

    expect(formulaBar()).toHaveFocus();

    await user.keyboard('{Control>}{End}{/Control}!');
    await user.tab();

    expect(grid).toHaveFocus();
    expect(text(0, 0)).toBe('Item!');

    await user.tab();

    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();

    await user.tab({ shift: true });

    expect(grid).toHaveFocus();

    await user.tab({ shift: true });

    expect(formulaBar()).toHaveFocus();

    await user.tab({ shift: true });

    expect(nameBox).toHaveFocus();

    await user.tab({ shift: true });

    expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus();
  });

  it('saves an edit when the user clicks the page and the formula bar is hidden', async () => {
    const { user, onChange } = setup({ formulaBar: false });
    await user.click(cell(1, 1));
    await user.keyboard('42');
    await user.click(document.body);

    expect(cellEditor()).toBeNull();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(text(1, 1)).toBe('42');
  });

  describe('columns', () => {
    it('shows the titles of the columns after their letters', () => {
      setup({ columns: [{ title: 'Item' }, {}, { title: 'Units' }] });
      const headers = screen.getAllByRole('columnheader');

      expect(headers[1]).toHaveAccessibleName('A Item');
      expect(headers[1].querySelector('[title]')).toHaveAttribute(
        'title',
        'Item',
      );
      expect(headers[2]).toHaveAccessibleName('B');
      expect(headers[3]).toHaveTextContent('C Units');
      expect(headers[4]).toHaveAccessibleName('D');
    });

    it('shows numbers in the format of their column', async () => {
      const { user, grid } = setup({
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

      await user.click(cell(1, 1));
      const active = document.getElementById(
        grid.getAttribute('aria-activedescendant')!,
      );

      expect(active).toHaveAccessibleName('$1,234.50 B2');
      // The formula bar, the editor and a copy have the plain number.
      expect(formulaBar()).toHaveValue('1234.5');
      expect(clipboard('copy')).toBe('1234.5');

      await user.keyboard('{Shift>}{ArrowDown}{/Shift}');

      expect(screen.getByText('Sum: $1,264.50')).toBeInTheDocument();
      expect(screen.getByText('Average: $632.25')).toBeInTheDocument();

      // A selection over more columns has no one format.
      await user.keyboard('{Shift>}{ArrowRight}{/Shift}');

      expect(screen.getByText('Sum: 1265.25')).toBeInTheDocument();
    });

    it('formats numbers in English when no language is set', () => {
      // Not the language of the runtime, which can differ between the
      // server and the browser.
      const numberFormat = vi.spyOn(Intl, 'NumberFormat');
      onTestFinished(() => numberFormat.mockRestore());
      setup({ columns: [{}, { format: { minimumFractionDigits: 2 } }] });

      expect(numberFormat).toHaveBeenCalledWith(['en'], {
        minimumFractionDigits: 2,
      });
      expect(text(1, 1)).toBe('49.00');
    });

    it('tells the parent the new width of a column', async () => {
      const onColumnResize = vi.fn();
      const { user } = setup({ columns: [{ width: 150 }], onColumnResize });
      const handle = screen
        .getAllByRole('columnheader')[1]
        .querySelector('[aria-hidden]')!;
      fireEvent.pointerDown(handle, { pointerId: 1, clientX: 100 });
      fireEvent.pointerMove(handle, { pointerId: 1, clientX: 130 });
      fireEvent.pointerMove(handle, { pointerId: 1, clientX: 160 });

      // Once, when the drag ends.
      expect(onColumnResize).not.toHaveBeenCalled();

      fireEvent.pointerUp(handle, { pointerId: 1 });

      expect(onColumnResize).toHaveBeenCalledExactlyOnceWith(0, 210);

      // A click on the edge does not change the width.
      fireEvent.pointerDown(handle, { pointerId: 1, clientX: 100 });
      fireEvent.pointerUp(handle, { pointerId: 1 });

      expect(onColumnResize).toHaveBeenCalledTimes(1);

      fireEvent.doubleClick(handle);

      expect(onColumnResize).toHaveBeenLastCalledWith(0, 150);

      await user.click(cell(0, 1));
      await user.keyboard('{Alt>}{Shift>}{ArrowRight}0{/Shift}{/Alt}');

      expect(onColumnResize.mock.calls.slice(-2)).toEqual([
        [1, 110],
        [1, 100],
      ]);
    });

    it('resizes a column by dragging the edge of its header', () => {
      setup({ columns: [{ width: 150 }] });
      const header = screen.getAllByRole('columnheader')[1];

      expect(header).toHaveStyle({ width: '150px' });

      const handle = header.querySelector('[aria-hidden]')!;
      fireEvent.pointerDown(handle, { pointerId: 1, clientX: 100 });
      fireEvent.pointerMove(handle, { pointerId: 1, clientX: 160 });

      expect(header).toHaveStyle({ width: '210px' });
      expect(cell(0, 0)).toHaveStyle({ width: '210px' });

      fireEvent.pointerMove(handle, { pointerId: 1, clientX: 160 });
      fireEvent.pointerMove(handle, { pointerId: 1, clientX: -500 });

      expect(header).toHaveStyle({ width: '24px' });

      fireEvent.pointerUp(handle, { pointerId: 1 });
      fireEvent.pointerMove(handle, { pointerId: 1, clientX: 300 });

      expect(header).toHaveStyle({ width: '24px' });
      // The resize does not select the column.
      expect(address()).toBe('A1');

      fireEvent.doubleClick(handle);

      expect(header).toHaveStyle({ width: '150px' });
      expect(screen.getAllByRole('columnheader')[2]).toHaveStyle({
        width: '100px',
      });
    });

    it('resizes the active column with the keys', async () => {
      const { user, grid } = setup({ columns: [{ width: 150 }] });
      await user.click(cell(0, 1));
      await user.keyboard('{Alt>}{Shift>}{ArrowRight}{ArrowRight}');

      expect(cell(0, 1)).toHaveStyle({ width: '120px' });
      expect(announcement()).toHaveTextContent('Column B, 120 pixels wide');

      await user.keyboard('{ArrowLeft}{/Shift}{/Alt}');

      expect(screen.getAllByRole('columnheader')[2]).toHaveStyle({
        width: '110px',
      });
      expect(announcement()).toHaveTextContent('Column B, 110 pixels wide');
      // The keys do not move or grow the selection, or start an edit.
      expect(address()).toBe('B1');
      expect(cellEditor()).not.toBeInTheDocument();
      expect(grid).toHaveFocus();
      expect(cell(0, 0)).toHaveStyle({ width: '150px' });

      // Never narrower than the smallest width.
      await user.keyboard(
        `{Alt>}{Shift>}${'{ArrowLeft}'.repeat(12)}{/Shift}{/Alt}`,
      );

      expect(cell(0, 1)).toHaveStyle({ width: '24px' });
      expect(announcement()).toHaveTextContent('Column B, 24 pixels wide');

      // The old width is not read again when the selection moves on.
      await user.keyboard('{ArrowLeft}');

      expect(announcement()).toBeEmptyDOMElement();
    });

    it('gives the active column its first width back with the keys', async () => {
      const { user } = setup({ columns: [{ width: 150 }], readOnly: true });
      await user.click(cell(0, 0));
      await user.keyboard('{Alt>}{Shift>}{ArrowRight}{/Shift}{/Alt}');

      expect(cell(0, 0)).toHaveStyle({ width: '160px' });

      // Option and Shift make another character of the 0 on a Mac.
      fireEvent.keyDown(screen.getByRole('grid'), {
        key: '‚',
        code: 'Digit0',
        altKey: true,
        shiftKey: true,
      });

      expect(cell(0, 0)).toHaveStyle({ width: '150px' });
      expect(announcement()).toHaveTextContent('Column A, 150 pixels wide');

      await user.keyboard('{ArrowRight}{Alt>}{Shift>}0{/Shift}{/Alt}');

      expect(cell(0, 1)).toHaveStyle({ width: '100px' });
      expect(announcement()).toHaveTextContent('Column B, 100 pixels wide');

      // Other keys with Alt and Shift are left alone.
      await user.keyboard('{Alt>}{Shift>}{ArrowDown}{/Shift}{/Alt}');

      expect(address()).toBe('B1:B2');
    });
  });

  describe('name box', () => {
    it('selects the cell or range the user types', async () => {
      const { user, grid } = setup();
      const nameBox = screen.getByRole('textbox', { name: 'Cell address' });
      await user.click(nameBox);
      await user.keyboard('c3{Enter}');

      expect(grid).toHaveFocus();
      expect(address()).toBe('C3');

      await user.click(nameBox);
      await user.keyboard('A1:B2{Enter}');

      expect(address()).toBe('A1:B2');

      await user.click(nameBox);
      await user.keyboard('nope{Enter}');

      expect(address()).toBe('A1:B2');

      await user.click(nameBox);
      await user.keyboard('D4{Escape}');

      expect(grid).toHaveFocus();
      expect(address()).toBe('A1:B2');

      await user.click(nameBox);
      await user.keyboard('x');
      await user.click(cell(0, 0));

      expect(address()).toBe('A1');
    });

    it('scrolls to the last column for an address past the edge', async () => {
      const { user, grid } = setup({
        defaultValue: [],
        rowCount: 100,
        columnCount: 40,
      });
      scrollable(grid);
      Object.defineProperty(grid, 'clientHeight', { value: 332 });
      Object.defineProperty(grid, 'clientWidth', { value: 548 });
      await user.click(screen.getByRole('textbox', { name: 'Cell address' }));
      await user.keyboard('ZZ1{Enter}');

      expect(address()).toBe('AN1');
      expect(grid.scrollLeft).toBe(4000 - 500);
    });
  });

  it('works with missing rows in the data', async () => {
    // eslint-disable-next-line no-sparse-arrays
    const { user, onChange } = setup({ defaultValue: [[1, '', 2], , [3]] });
    await user.click(cell(0, 0));
    await user.keyboard(
      '{Shift>}{ArrowDown}{ArrowDown}{ArrowRight}{ArrowRight}{/Shift}',
    );

    expect(screen.getByText('Count: 3')).toBeVisible();

    await user.keyboard('{Delete}');

    expect(text(2, 0)).toBe('');
    expect(lastData(onChange)).toEqual([['', '', ''], [], ['']]);
  });

  it('formats status bar Count as a plain count in a currency or percent column', async () => {
    const { user } = setup({
      columns: [{ format: { style: 'currency', currency: 'USD' } }],
      defaultValue: [[10], [20]],
    });
    await user.click(cell(0, 0));
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}');

    expect(screen.getByText('Sum: $30.00')).toBeVisible();
    expect(screen.getByText('Count: 2')).toBeVisible();
  });

  describe('status bar on a big selection', () => {
    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    afterEach(() => {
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

    it('sums in chunks, and shows only the sum of the newest selection', () => {
      setup({ defaultValue: big });
      selectColumn(1);

      // Not summed yet: the page takes input first.
      expect(screen.queryByText(/Sum/)).not.toBeInTheDocument();

      act(() => {
        vi.advanceTimersToNextTimer();
      });

      expect(screen.queryByText(/Sum/)).not.toBeInTheDocument();

      // A new selection before the first one is done.
      selectColumn(2);
      act(() => {
        vi.runAllTimers();
      });

      expect(screen.getByText('Sum: 75000')).toBeVisible();
      expect(screen.queryByText('Sum: 30000')).not.toBeInTheDocument();
    });

    it('keeps the status bar while it sums, so the page does not jump', () => {
      setup({ defaultValue: big });
      const bar = document.querySelector('[class*="statusBar"]');

      expect(bar).not.toBeNull();

      selectColumn(1);

      expect(screen.queryByText(/Sum/)).not.toBeInTheDocument();
      expect(document.querySelector('[class*="statusBar"]')).toBe(bar);

      act(() => {
        vi.runAllTimers();
      });

      expect(screen.getByText('Sum: 30000')).toBeVisible();
    });

    it('starts over when the data changes', () => {
      const onChange = vi.fn();
      const { rerender } = render(
        <Spreadsheet value={big} onChange={onChange} />,
      );
      selectColumn(1);
      act(() => {
        vi.runAllTimers();
      });

      expect(screen.getByText('Sum: 30000')).toBeVisible();

      rerender(<Spreadsheet value={big.map(() => [2])} onChange={onChange} />);

      expect(screen.queryByText(/Sum/)).not.toBeInTheDocument();

      act(() => {
        vi.runAllTimers();
      });

      expect(screen.getByText('Sum: 60000')).toBeVisible();
    });
  });

  describe('status bar', () => {
    it('shows the sum, average and count of the selection', async () => {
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
  });

  describe('controlled', () => {
    it('shows the value and reports changes', async () => {
      function Controlled() {
        const [value, setValue] = useState<SpreadsheetData>([['a']]);
        return (
          <>
            <Spreadsheet value={value} onChange={setValue} />
            <output>{String(value[0]?.[0])}</output>
          </>
        );
      }
      const user = userEvent.setup();
      render(<Controlled />);
      await user.click(cell(0, 0));
      await user.keyboard('b{Enter}');

      expect(screen.getByRole('status')).toHaveTextContent('b');
      expect(text(0, 0)).toBe('b');
    });

    it('forgets the undo history when the parent gives other data', async () => {
      const onChange = vi.fn();
      const user = userEvent.setup();
      const { rerender } = render(
        <Spreadsheet value={[['a']]} onChange={onChange} />,
      );
      await user.click(cell(0, 0));
      await user.keyboard('b{Enter}');
      rerender(<Spreadsheet value={lastData(onChange)} onChange={onChange} />);
      await user.keyboard('{Control>}z{/Control}');

      expect(lastData(onChange)).toEqual([['a']]);

      // Another file.
      rerender(<Spreadsheet value={[['new']]} onChange={onChange} />);
      onChange.mockClear();
      await user.keyboard('{Control>}z{/Control}{Control>}y{/Control}');

      expect(onChange).not.toHaveBeenCalled();
    });

    it('a change the parent says no to can not be undone', async () => {
      const onChange = vi.fn();
      const user = userEvent.setup();
      const { rerender } = render(
        <Spreadsheet value={[['a']]} onChange={onChange} />,
      );
      await user.click(cell(0, 0));
      // The parent says no to b, and takes c.
      await user.keyboard('b{Enter}');
      await user.click(cell(0, 0));
      await user.keyboard('c{Enter}');
      rerender(<Spreadsheet value={lastData(onChange)} onChange={onChange} />);

      expect(text(0, 0)).toBe('c');

      await user.keyboard('{Control>}z{/Control}');

      expect(lastData(onChange)).toEqual([['a']]);

      rerender(<Spreadsheet value={lastData(onChange)} onChange={onChange} />);
      onChange.mockClear();
      // Only one change to undo.
      await user.keyboard('{Control>}z{/Control}');

      expect(onChange).not.toHaveBeenCalled();

      await user.keyboard('{Control>}y{/Control}');

      expect(lastData(onChange)).toEqual([['c']]);
    });

    it('shows what the parent gives, also when it ignores a change', async () => {
      const onChange = vi.fn();
      const user = userEvent.setup();
      render(<Spreadsheet value={[['a']]} onChange={onChange} />);
      await user.click(cell(0, 0));
      await user.keyboard('b{Enter}');

      expect(onChange).toHaveBeenCalledWith([['b']]);
      expect(text(0, 0)).toBe('a');
    });
  });

  it('ignores a second pointer touching the same handle during column resize', () => {
    const onColumnResize = vi.fn();
    render(
      <Spreadsheet
        value={[['a', 'b']]}
        onChange={vi.fn()}
        onColumnResize={onColumnResize}
      />,
    );
    const header = screen.getByRole('columnheader', { name: 'A' });
    const handle = header.querySelector<HTMLElement>('[aria-hidden="true"]')!;

    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 100 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 140 });
    // A second finger touching, moving, and lifting on the same handle must be
    // ignored so it cannot overwrite the column width or emit a second callback.
    fireEvent.pointerDown(handle, { pointerId: 2, clientX: 100 });
    fireEvent.pointerMove(handle, { pointerId: 2, clientX: 180 });
    fireEvent.pointerUp(handle, { pointerId: 2, clientX: 180 });

    expect(onColumnResize).not.toHaveBeenCalled();
    expect(header.style.width).toBe('140px');

    fireEvent.pointerUp(handle, { pointerId: 1, clientX: 140 });

    expect(onColumnResize).toHaveBeenCalledTimes(1);
    expect(onColumnResize).toHaveBeenCalledWith(0, 140);
    expect(header.style.width).toBe('140px');
  });

  it('releases the column resize lock on lostpointercapture and if the handle disconnects', () => {
    const onColumnResize = vi.fn();
    render(
      <Spreadsheet
        value={[['a', 'b']]}
        onChange={vi.fn()}
        onColumnResize={onColumnResize}
      />,
    );
    const headerA = screen.getByRole('columnheader', { name: 'A' });
    const handleA = headerA.querySelector<HTMLElement>('[aria-hidden="true"]')!;
    const headerB = screen.getByRole('columnheader', { name: 'B' });
    const handleB = headerB.querySelector<HTMLElement>('[aria-hidden="true"]')!;

    fireEvent.pointerDown(handleA, { pointerId: 1, clientX: 100 });
    fireEvent.pointerMove(handleA, { pointerId: 1, clientX: 130 });
    const lost = new Event('lostpointercapture', { bubbles: true });
    Object.defineProperty(lost, 'pointerId', { value: 1 });
    fireEvent(handleA, lost);

    expect(onColumnResize).toHaveBeenCalledWith(0, 130);

    // If a virtualized header unmounts mid-drag, releasing on the document
    // commits the visible width and releases the lock for other columns.
    fireEvent.pointerDown(handleA, { pointerId: 2, clientX: 100 });
    fireEvent.pointerMove(handleA, { pointerId: 2, clientX: 145 });
    handleA.remove();
    const docLost = new Event('lostpointercapture', { bubbles: true });
    Object.defineProperty(docLost, 'pointerId', { value: 2 });
    fireEvent(document, docLost);

    expect(onColumnResize).toHaveBeenCalledWith(0, 175);

    fireEvent.pointerDown(handleB, { pointerId: 3, clientX: 100 });
    fireEvent.pointerMove(handleB, { pointerId: 3, clientX: 150 });
    fireEvent.pointerUp(handleB, { pointerId: 3, clientX: 150 });

    expect(onColumnResize).toHaveBeenCalledWith(1, 150);
  });

  // Counts the capture listeners on the document that end a column resize.
  const trackEndListeners = () => {
    const live = new Set<EventListenerOrEventListenerObject>();
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    add.mockImplementation(function (this: Document, type, listener, options) {
      if (type === 'pointerup' && options === true && listener) {
        live.add(listener);
      }
      return EventTarget.prototype.addEventListener.call(
        this,
        type,
        listener,
        options,
      );
    });
    remove.mockImplementation(function (
      this: Document,
      type,
      listener,
      options,
    ) {
      if (type === 'pointerup' && options === true && listener) {
        live.delete(listener);
      }
      return EventTarget.prototype.removeEventListener.call(
        this,
        type,
        listener,
        options,
      );
    });
    return {
      live,
      restore: () => {
        add.mockRestore();
        remove.mockRestore();
      },
    };
  };

  it('removes the column resize listeners when the sheet unmounts mid-drag', () => {
    const tracked = trackEndListeners();
    try {
      const onColumnResize = vi.fn();
      const { unmount } = render(
        <Spreadsheet
          value={[['a', 'b']]}
          onChange={vi.fn()}
          onColumnResize={onColumnResize}
        />,
      );
      const handle = screen
        .getByRole('columnheader', { name: 'A' })
        .querySelector<HTMLElement>('[aria-hidden="true"]')!;
      fireEvent.pointerDown(handle, { pointerId: 1, clientX: 100 });
      fireEvent.pointerMove(handle, { pointerId: 1, clientX: 130 });

      expect(tracked.live.size).toBe(1);

      unmount();

      expect(tracked.live.size).toBe(0);

      fireEvent.pointerUp(document, { pointerId: 1 });

      expect(onColumnResize).not.toHaveBeenCalled();
    } finally {
      tracked.restore();
    }
  });

  it('ends a resize whose header left the DOM before a new one starts', () => {
    const tracked = trackEndListeners();
    try {
      const onColumnResize = vi.fn();
      render(
        <Spreadsheet
          value={[['a', 'b']]}
          onChange={vi.fn()}
          onColumnResize={onColumnResize}
        />,
      );
      const handleA = screen
        .getByRole('columnheader', { name: 'A' })
        .querySelector<HTMLElement>('[aria-hidden="true"]')!;
      const handleB = screen
        .getByRole('columnheader', { name: 'B' })
        .querySelector<HTMLElement>('[aria-hidden="true"]')!;
      fireEvent.pointerDown(handleA, { pointerId: 1, clientX: 100 });
      fireEvent.pointerMove(handleA, { pointerId: 1, clientX: 130 });
      // A virtualized header leaves the DOM, and its pointerup never comes.
      handleA.remove();
      fireEvent.pointerDown(handleB, { pointerId: 2, clientX: 100 });

      // The first drag ends with the width it showed.
      expect(onColumnResize).toHaveBeenCalledExactlyOnceWith(0, 130);
      expect(tracked.live.size).toBe(1);

      fireEvent.pointerMove(handleB, { pointerId: 2, clientX: 150 });
      fireEvent.pointerUp(handleB, { pointerId: 2 });

      expect(onColumnResize).toHaveBeenLastCalledWith(1, 150);
      expect(tracked.live.size).toBe(0);

      fireEvent.pointerUp(document, { pointerId: 1 });

      expect(onColumnResize).toHaveBeenCalledTimes(2);
    } finally {
      tracked.restore();
    }
  });
});

test('a grid key consumed during capture leaves the selection alone', async () => {
  const { grid, user } = setup({ onKeyDownCapture: (e) => e.preventDefault() });
  await user.click(grid);
  await user.keyboard('{ArrowRight}');

  expect(address()).toBe('A1');
});

test('inline column and lock settings only redraw rows that change', () => {
  const prototype: { readonly format: unknown } = Intl.NumberFormat.prototype;
  const formatted = vi.spyOn(prototype, 'format', 'get');
  onTestFinished(() => formatted.mockRestore());
  const sheet = (locked: number, width = 120) => (
    <Spreadsheet
      defaultValue={DATA}
      columns={[{}, { width, format: { minimumFractionDigits: 2 } }]}
      readOnly={(row) => row === locked}
    />
  );
  const { rerender } = render(sheet(1));

  expect(text(1, 1)).toBe('49.00');

  formatted.mockClear();
  rerender(sheet(1));

  expect(formatted).not.toHaveBeenCalled();

  rerender(sheet(2, 180));

  expect(cell(1, 1)).not.toHaveAttribute('aria-readonly');
  expect(cell(2, 1)).toHaveAttribute('aria-readonly', 'true');
  expect(cell(2, 1).style.width).toBe('180px');
});

test('right-clicking the fill handle or a column resize handle does not start a drag', () => {
  const onColumnResize = vi.fn();
  const { container } = render(
    <Spreadsheet
      defaultValue={DATA}
      columns={[{ width: 120 }, { width: 120 }]}
      onColumnResize={onColumnResize}
    />,
  );

  const resize = container.querySelector<HTMLElement>(
    '[class*="resizeHandle"]',
  )!;
  fireEvent.pointerDown(resize, {
    button: 2,
    isPrimary: true,
    pointerId: 1,
    clientX: 120,
  });
  fireEvent.pointerMove(resize, { pointerId: 1, clientX: 200 });
  fireEvent.pointerUp(document.body, { pointerId: 1, clientX: 200 });

  expect(onColumnResize).not.toHaveBeenCalled();

  const fill = container.querySelector<HTMLElement>('[class*="fillHandle"]')!;
  const down = new MouseEvent('pointerdown', {
    bubbles: true,
    cancelable: true,
    button: 2,
  });
  fireEvent(fill, down);

  expect(down.defaultPrevented).toBe(false);
});
