import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef, useState } from 'react';

import {
  SmartTable,
  type SmartTableDefinition,
  Table,
  TableContainer,
} from './Table';

import { LocaleProvider } from '../LocaleProvider';
import { searchText } from '../searchText';

// The real searchText, so the tests can count how often a text is made
// ready for search.
vi.mock('../searchText', async (importOriginal) => {
  const actual = await importOriginal<{ searchText: typeof searchText }>();
  return { searchText: vi.fn(actual.searchText) };
});

interface Fruit {
  id: number;
  name: string;
  price: number;
}

const fruits: Fruit[] = [
  { id: 1, name: 'Banana', price: 3 },
  { id: 2, name: 'Apple', price: 5 },
  { id: 3, name: 'Cherry', price: 1 },
];

const header = () => (
  <tr>
    <th>Name</th>
    <th>Price</th>
  </tr>
);

const row = (fruit: Fruit) => (
  <tr key={fruit.id}>
    <td>{fruit.name}</td>
    <td>{fruit.price}</td>
  </tr>
);

test('<TableContainer /> keeps its own class and the given one', () => {
  render(<TableContainer className="mine" data-testid="container" />);

  const container = screen.getByTestId('container');

  expect(container).toHaveClass('mine');
  expect(container.className.split(' ')).toHaveLength(2);
});

test('<TableContainer /> observes a child mounted later and updates tabIndex', async () => {
  const observed = new Set<Element>();
  let resizeCallback: ResizeObserverCallback | undefined;
  const originalResizeObserver = globalThis.ResizeObserver;

  class MockResizeObserver {
    constructor(callback: ResizeObserverCallback) {
      resizeCallback = callback;
    }

    observe(target: Element) {
      observed.add(target);
    }

    unobserve(target: Element) {
      observed.delete(target);
    }

    disconnect() {
      observed.clear();
    }
  }

  globalThis.ResizeObserver =
    MockResizeObserver as unknown as typeof ResizeObserver;

  try {
    const { rerender } = render(<TableContainer data-testid="container" />);
    const container = screen.getByTestId('container');
    let scrollWidth = 200;
    Object.defineProperty(container, 'clientWidth', {
      configurable: true,
      get: () => 200,
    });
    Object.defineProperty(container, 'scrollWidth', {
      configurable: true,
      get: () => scrollWidth,
    });

    expect(container).not.toHaveAttribute('tabindex');

    rerender(
      <TableContainer data-testid="container">
        <table data-testid="late-table" />
      </TableContainer>,
    );
    const lateTable = screen.getByTestId('late-table');

    await waitFor(() => expect(observed.has(lateTable)).toBe(true));

    scrollWidth = 500;
    act(() => {
      resizeCallback?.([], {} as ResizeObserver);
    });

    expect(container).toHaveAttribute('tabindex', '0');
  } finally {
    globalThis.ResizeObserver = originalResizeObserver;
  }
});

test('<Table /> renders the header and a row per item', () => {
  const ref = createRef<HTMLTableElement>();
  render(
    <Table
      ref={ref}
      className="mine"
      caption="Fruits"
      items={fruits}
      renderHeaderRow={header}
      renderRow={row}
    />,
  );

  const table = screen.getByRole('table', { name: 'Fruits' });

  expect(ref.current).toBe(table);
  expect(table).toHaveClass('mine');
  expect(screen.getAllByRole('columnheader')).toHaveLength(2);
  expect(screen.getAllByRole('row')).toHaveLength(4);
  expect(screen.getByRole('cell', { name: 'Banana' })).toBeInTheDocument();
});

test('a zero caption names the table', () => {
  render(
    <Table
      caption={0}
      items={fruits}
      renderHeaderRow={header}
      renderRow={row}
    />,
  );

  expect(screen.getByRole('table')).toHaveAccessibleName('0');
});

test('<Table /> shows the empty state with the number of columns', () => {
  const renderEmpty = vi.fn(({ numColumns }: { numColumns: number }) => (
    <tr>
      <td colSpan={numColumns}>Nothing here</td>
    </tr>
  ));
  render(
    <Table
      items={[]}
      renderHeaderRow={header}
      renderRow={row}
      renderEmpty={renderEmpty}
    />,
  );

  expect(screen.getByRole('cell', { name: 'Nothing here' })).toHaveAttribute(
    'colspan',
    '2',
  );
  expect(screen.queryByRole('caption')).toBeNull();
});

test('<Table /> shows a spinner instead of the empty state while pending', () => {
  const { container } = render(
    <Table
      isPending
      items={[]}
      renderHeaderRow={header}
      renderRow={row}
      renderEmpty={() => (
        <tr>
          <td>Nothing here</td>
        </tr>
      )}
      renderFooter={({ numColumns }) => (
        <tr>
          <td colSpan={numColumns}>Footer</td>
        </tr>
      )}
    />,
  );

  expect(screen.queryByText('Nothing here')).toBeNull();

  const spinnerCell = container.querySelector('td[data-align="center"]');

  expect(spinnerCell).toHaveAttribute('colspan', '2');
  expect(spinnerCell?.querySelector('svg, [role="progressbar"], *')).not.toBe(
    null,
  );
  expect(screen.getByRole('cell', { name: 'Footer' })).toHaveAttribute(
    'colspan',
    '2',
  );
});

test('<Table /> renders no rows and no empty state without items', () => {
  const renderEmpty = vi.fn(() => null);
  render(
    <Table
      items={null}
      renderHeaderRow={header}
      renderRow={row}
      renderEmpty={renderEmpty}
    />,
  );

  expect(screen.getAllByRole('row')).toHaveLength(1);
  expect(renderEmpty).not.toHaveBeenCalled();
});

const cellsInColumn = (index: number) =>
  within(screen.getAllByRole('rowgroup')[1])
    .getAllByRole('row')
    .map((tr) => within(tr).getAllByRole('cell')[index].textContent);

test('<SmartTable /> makes columns from the keys of the items', async () => {
  const user = userEvent.setup();
  render(<SmartTable items={fruits} />);

  const headers = screen.getAllByRole('columnheader');

  expect(headers.map((th) => th.textContent?.trim())).toEqual([
    'id',
    'name',
    'price',
  ]);
  expect(cellsInColumn(1)).toEqual(['Banana', 'Apple', 'Cherry']);

  await user.click(screen.getByRole('button', { name: /name/ }));

  expect(cellsInColumn(1)).toEqual(['Apple', 'Banana', 'Cherry']);

  await user.click(screen.getByRole('button', { name: /name/ }));

  expect(cellsInColumn(1)).toEqual(['Cherry', 'Banana', 'Apple']);
});

test('<SmartTable /> uses the given columns', async () => {
  const user = userEvent.setup();
  render(
    <SmartTable
      items={fruits}
      getRowId={(fruit) => fruit.name}
      columns={[
        {
          id: 'name',
          header: 'Fruit',
          renderCell: (fruit) => fruit.name.toUpperCase(),
          sort: (fruit) => fruit.name,
          width: 70,
        },
        {
          id: 'price',
          header: 'Price',
          renderCell: (fruit) => `$${fruit.price}`,
        },
      ]}
    />,
  );

  expect(screen.getByRole('cell', { name: 'BANANA' })).toHaveStyle({
    width: '70%',
  });
  expect(screen.getByRole('cell', { name: '$3' }).style.width).toBe('');

  // A column without a sort function sorts by the field with its id.
  await user.click(screen.getByRole('button', { name: /Price/ }));

  expect(cellsInColumn(0)).toEqual(['CHERRY', 'BANANA', 'APPLE']);
});

test('<SmartTable /> pages through many items', async () => {
  const user = userEvent.setup();
  const many = Array.from({ length: 15 }, (_, i) => ({ id: i, n: i }));
  render(<SmartTable items={many} />);

  expect(cellsInColumn(1)).toHaveLength(10);
  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '1 to 10 of 15',
  );

  await user.click(screen.getByRole('button', { name: 'Increase' }));

  expect(cellsInColumn(1)).toEqual(['10', '11', '12', '13', '14']);
});

test('<SmartTable /> does not sort again when the page changes', async () => {
  const user = userEvent.setup();
  const many = Array.from({ length: 15 }, (_, i) => ({ id: i, n: 15 - i }));
  const sort = vi.fn((item: { n: number }) => item.n);
  const columns = [
    { id: 'n', header: 'N', renderCell: (item: { n: number }) => item.n, sort },
  ];
  render(<SmartTable items={many} columns={columns} />);
  await user.click(screen.getByRole('button', { name: /^N/ }));
  sort.mockClear();

  await user.click(screen.getByRole('button', { name: 'Increase' }));

  expect(cellsInColumn(0)).toEqual(['11', '12', '13', '14', '15']);
  expect(sort).not.toHaveBeenCalled();
});

test('<SmartTable /> gives each row its own key when items have no id', () => {
  const consoleError = vi.spyOn(console, 'error');
  const items = [{ name: 'a' }, { name: 'b' }];
  const { rerender } = render(<SmartTable items={items} />);

  expect(cellsInColumn(0)).toEqual(['a', 'b']);

  // The same objects keep their keys, also in a new order.
  const [a] = screen.getAllByRole('row').slice(1);
  rerender(<SmartTable items={items.slice().reverse()} />);

  expect(cellsInColumn(0)).toEqual(['b', 'a']);
  expect(screen.getAllByRole('row')[2]).toBe(a);
  expect(consoleError).not.toHaveBeenCalled();

  consoleError.mockRestore();
});

test('<SmartTable /> gives each row its own key when the id is null or undefined', () => {
  const consoleError = vi.spyOn(console, 'error');
  const items: { id?: number | null; name: string }[] = [
    { id: undefined, name: 'a' },
    { id: undefined, name: 'b' },
    { id: null, name: 'c' },
    { id: null, name: 'd' },
    { id: 0, name: 'e' },
  ];
  const columns: SmartTableDefinition<(typeof items)[number]>[] = [
    { id: 'name', header: 'Name', renderCell: (item) => item.name },
  ];
  const { rerender } = render(<SmartTable items={items} columns={columns} />);

  expect(cellsInColumn(0)).toEqual(['a', 'b', 'c', 'd', 'e']);

  // The same objects keep their keys, also in a new order.
  const [a, , c] = screen.getAllByRole('row').slice(1);
  rerender(<SmartTable items={items.slice().reverse()} columns={columns} />);

  expect(cellsInColumn(0)).toEqual(['e', 'd', 'c', 'b', 'a']);
  expect(screen.getAllByRole('row')[5]).toBe(a);
  expect(screen.getAllByRole('row')[3]).toBe(c);
  expect(consoleError).not.toHaveBeenCalled();

  consoleError.mockRestore();
});

test('<SmartTable /> does not give a row without id the key of a real id', () => {
  const consoleError = vi.spyOn(console, 'error');
  // Real ids that look like made-up keys. The made-up key of the draft
  // row is one of them, as fewer than 100 rows in this file have no id.
  const items: { id?: string; name: string }[] = [
    { name: 'draft' },
    ...Array.from({ length: 100 }, (_, i) => ({
      id: `row-${i}`,
      name: `saved ${i}`,
    })),
  ];
  const columns: SmartTableDefinition<(typeof items)[number]>[] = [
    {
      id: 'name',
      header: 'Name',
      renderCell: (item) => item.name,
      sort: false,
    },
  ];
  render(<SmartTable items={items} columns={columns} limits={[200]} />);

  expect(cellsInColumn(0)).toHaveLength(101);
  expect(consoleError).not.toHaveBeenCalled();

  consoleError.mockRestore();
});

test('<SmartTable /> renders without items', () => {
  render(<SmartTable items={null} />);

  expect(screen.queryAllByRole('columnheader')).toHaveLength(0);
  expect(screen.getByText(/to/).parentElement).toHaveTextContent('of 0');
});

test('<SmartTable /> renders without items while sorted', () => {
  render(
    <SmartTable
      items={null}
      columns={[{ id: 'name', header: 'Name', renderCell: () => null }]}
      defaultSortColumns={['name']}
    />,
  );

  expect(screen.getByRole('columnheader')).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  expect(screen.getAllByRole('rowgroup')).toHaveLength(2);
});

test('<Table /> counts the header cells again when the header changes', async () => {
  const footer = ({ numColumns }: { numColumns: number }) => (
    <tr>
      <td colSpan={numColumns}>Footer</td>
    </tr>
  );

  const threeColumns = () => (
    <tr>
      <th>Name</th>
      <th>Price</th>
      <th>Stock</th>
    </tr>
  );
  const { rerender } = render(
    <Table
      items={fruits}
      renderHeaderRow={header}
      renderRow={row}
      renderFooter={footer}
    />,
  );
  const footerCell = screen.getByRole('cell', { name: 'Footer' });

  expect(footerCell).toHaveAttribute('colspan', '2');

  // Rendering again with the same header does not count again.
  const rows = vi.spyOn(HTMLTableSectionElement.prototype, 'rows', 'get');
  rerender(
    <Table
      items={fruits.slice(0, 1)}
      renderHeaderRow={header}
      renderRow={row}
      renderFooter={footer}
    />,
  );

  expect(rows).not.toHaveBeenCalled();

  rows.mockRestore();

  rerender(
    <Table
      items={fruits}
      renderHeaderRow={threeColumns}
      renderRow={row}
      renderFooter={footer}
    />,
  );
  await waitFor(() => expect(footerCell).toHaveAttribute('colspan', '3'));
});

const footer = ({ numColumns }: { numColumns: number }) => (
  <tr>
    <td colSpan={numColumns}>Footer</td>
  </tr>
);

test('<Table /> counts columns from colSpan and rowSpan in the header', () => {
  const { container } = render(
    <Table
      isPending
      items={[]}
      renderHeaderRow={() => (
        <>
          <tr>
            <th rowSpan={2}>Name</th>
            <th colSpan={3}>Price</th>
          </tr>
          <tr>
            <th>Today</th>
            <th>Week</th>
            <th>Year</th>
          </tr>
        </>
      )}
      renderRow={row}
      renderFooter={footer}
    />,
  );

  expect(container.querySelector('td[data-align="center"]')).toHaveAttribute(
    'colspan',
    '4',
  );
  expect(screen.getByRole('cell', { name: 'Footer' })).toHaveAttribute(
    'colspan',
    '4',
  );
});

test('<Table /> counts columns that rowSpan carries into a wider row', () => {
  render(
    <Table
      items={[]}
      renderHeaderRow={() => (
        <>
          <tr>
            <th rowSpan={2}>Name</th>
            <th>Price</th>
          </tr>
          <tr>
            <th>Today</th>
            <th>Week</th>
          </tr>
          <tr>
            <th rowSpan={0}>Note</th>
            <th>A</th>
          </tr>
          <tr>
            <th>B</th>
            <th>C</th>
            <th>D</th>
          </tr>
        </>
      )}
      renderRow={row}
      renderFooter={footer}
    />,
  );

  expect(screen.getByRole('cell', { name: 'Footer' })).toHaveAttribute(
    'colspan',
    '4',
  );
});

test('<Table /> counts again when a header colSpan changes', async () => {
  function spanHeader(span: number) {
    return function SpanHeader() {
      return (
        <tr>
          <th colSpan={span}>Name</th>
          <th>Price</th>
        </tr>
      );
    };
  }
  const { rerender } = render(
    <Table
      items={fruits}
      renderHeaderRow={spanHeader(1)}
      renderRow={row}
      renderFooter={footer}
    />,
  );
  const footerCell = screen.getByRole('cell', { name: 'Footer' });

  expect(footerCell).toHaveAttribute('colspan', '2');

  rerender(
    <Table
      items={fruits}
      renderHeaderRow={spanHeader(3)}
      renderRow={row}
      renderFooter={footer}
    />,
  );
  await waitFor(() => expect(footerCell).toHaveAttribute('colspan', '4'));
});

test('<Table /> has no columns without a header row', () => {
  render(
    <Table
      items={[]}
      renderHeaderRow={() => null}
      renderRow={row}
      renderFooter={footer}
    />,
  );

  expect(screen.getByRole('cell', { name: 'Footer' })).toHaveAttribute(
    'colspan',
    '0',
  );
});

test('<Table /> uses the given number of columns', () => {
  render(
    <Table
      items={[]}
      numColumns={5}
      renderHeaderRow={header}
      renderRow={row}
      renderEmpty={({ numColumns }) => (
        <tr>
          <td colSpan={numColumns}>Nothing here</td>
        </tr>
      )}
    />,
  );

  expect(screen.getByRole('cell', { name: 'Nothing here' })).toHaveAttribute(
    'colspan',
    '5',
  );
});

const fruitColumns: SmartTableDefinition<Fruit>[] = [
  { id: 'name', header: 'Fruit', renderCell: (fruit) => fruit.name },
  {
    id: 'price',
    header: 'Price',
    renderCell: (fruit) => `$${fruit.price}`,
    align: 'right',
  },
  {
    id: 'actions',
    header: 'Actions',
    renderCell: () => 'Edit',
    sort: false,
  },
];

test('<SmartTable /> passes table props on to the table', () => {
  const ref = createRef<HTMLTableElement>();
  render(
    <SmartTable
      ref={ref}
      items={[]}
      columns={fruitColumns}
      caption="Fruits"
      className="mine"
      style={{ color: 'red' }}
      data-testid="table"
      renderEmpty={({ numColumns }) => (
        <tr>
          <td colSpan={numColumns}>No fruits</td>
        </tr>
      )}
      renderFooter={({ numColumns }) => (
        <tr>
          <td colSpan={numColumns}>Sum</td>
        </tr>
      )}
    />,
  );

  const table = screen.getByRole('table', { name: 'Fruits' });

  expect(ref.current).toBe(table);
  expect(table).toHaveClass('mine');
  expect(table).toHaveStyle({ color: 'rgb(255, 0, 0)' });
  expect(table).toHaveAttribute('data-testid', 'table');
  expect(screen.getByRole('cell', { name: 'No fruits' })).toHaveAttribute(
    'colspan',
    '3',
  );
  expect(screen.getByRole('cell', { name: 'Sum' })).toHaveAttribute(
    'colspan',
    '3',
  );
});

test('<SmartTable /> shows a spinner while pending', () => {
  const { container } = render(
    <SmartTable
      isPending
      items={[]}
      columns={fruitColumns}
      renderEmpty={() => (
        <tr>
          <td>No fruits</td>
        </tr>
      )}
    />,
  );

  expect(screen.queryByText('No fruits')).toBeNull();
  expect(container.querySelector('td[data-align="center"]')).toHaveAttribute(
    'colspan',
    '3',
  );
});

test('<SmartTable /> does not show the empty state before items load', () => {
  render(
    <SmartTable
      items={null}
      columns={fruitColumns}
      renderEmpty={() => (
        <tr>
          <td>No fruits</td>
        </tr>
      )}
    />,
  );

  expect(screen.queryByText('No fruits')).toBeNull();
});

test('<SmartTable /> aligns columns and leaves out sorting on some', () => {
  render(<SmartTable items={fruits} columns={fruitColumns} />);

  const price = screen.getByRole('columnheader', { name: /Price/ });

  expect(price).toHaveAttribute('data-align', 'right');
  expect(screen.getByRole('cell', { name: '$3' })).toHaveAttribute(
    'data-align',
    'right',
  );
  expect(screen.getByRole('cell', { name: 'Banana' })).not.toHaveAttribute(
    'data-align',
  );

  const actions = screen.getByRole('columnheader', { name: 'Actions' });

  expect(actions).not.toHaveAttribute('data-sortable');
  expect(within(actions).queryByRole('button')).toBeNull();
  expect(screen.getAllByRole('button', { name: /Fruit|Price/ })).toHaveLength(
    2,
  );
});

test('<SmartTable /> starts with the default sort columns and page size', async () => {
  const user = userEvent.setup();
  const onSortChange = vi.fn();
  const many = Array.from({ length: 30 }, (_, i) => ({ id: i, n: i }));
  render(
    <SmartTable
      items={many}
      defaultSortColumns={['-n']}
      onSortChange={onSortChange}
      limits={[5, 50]}
    />,
  );

  expect(cellsInColumn(1)).toEqual(['29', '28', '27', '26', '25']);
  expect(screen.getByRole('columnheader', { name: /^n/ })).toHaveAttribute(
    'aria-sort',
    'descending',
  );

  await user.click(screen.getByRole('button', { name: /^n/ }));

  expect(onSortChange).toHaveBeenLastCalledWith([]);
  expect(cellsInColumn(1)).toEqual(['0', '1', '2', '3', '4']);
});

function ServerTable({
  onFetch,
}: {
  onFetch: (query: { sort: string[]; page: number; limit: number }) => void;
}) {
  const [sort, setSort] = useState<string[]>([]);
  const [page, setPage] = useState(2);
  const [limit, setLimit] = useState(10);
  onFetch({ sort, page, limit });
  // A real server sorts and slices. These items are in the wrong order, to
  // show that the table does not sort or slice them again.
  return (
    <SmartTable
      manual
      items={fruits}
      total={42}
      columns={fruitColumns}
      sortColumns={sort}
      onSortChange={(next) => {
        setSort(next);
        setPage(1);
      }}
      page={page}
      onPageChange={setPage}
      limit={limit}
      onLimitChange={setLimit}
    />
  );
}

test('<SmartTable manual /> leaves sorting and paging to the server', async () => {
  const user = userEvent.setup();
  const onFetch = vi.fn();
  render(<ServerTable onFetch={onFetch} />);

  expect(cellsInColumn(0)).toEqual(['Banana', 'Apple', 'Cherry']);
  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '11 to 20 of 42',
  );
  expect(screen.getByRole('spinbutton')).toHaveValue('2');

  await user.click(screen.getByRole('button', { name: /Fruit/ }));

  expect(onFetch).toHaveBeenLastCalledWith({
    sort: ['name'],
    page: 1,
    limit: 10,
  });
  expect(cellsInColumn(0)).toEqual(['Banana', 'Apple', 'Cherry']);
  expect(screen.getByRole('columnheader', { name: /Fruit/ })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );

  await user.click(screen.getByRole('button', { name: 'Increase' }));

  expect(onFetch).toHaveBeenLastCalledWith({
    sort: ['name'],
    page: 2,
    limit: 10,
  });

  await user.click(screen.getByRole('button', { name: '10 per page' }));
  await user.click(
    await screen.findByRole('menuitemradio', { name: '50 per page' }),
  );

  expect(onFetch).toHaveBeenLastCalledWith({
    sort: ['name'],
    page: 1,
    limit: 50,
  });
});

test('<SmartTable manual /> counts the items when no total is given', () => {
  const { rerender } = render(
    <SmartTable manual items={fruits} columns={fruitColumns} />,
  );

  expect(screen.getByText(/to/).parentElement).toHaveTextContent('1 to 3 of 3');

  // While loading, it shows the last count.
  rerender(<SmartTable manual items={null} columns={fruitColumns} />);

  expect(screen.getByText(/to/).parentElement).toHaveTextContent('1 to 3 of 3');
});

test('<SmartTable manual /> reports the page when a smaller total moves it', async () => {
  const user = userEvent.setup();
  const onPageChange = vi.fn();
  const table = (total: number) => (
    <SmartTable
      manual
      items={fruits}
      total={total}
      columns={fruitColumns}
      onPageChange={onPageChange}
    />
  );
  const { rerender } = render(table(100));
  const input = screen.getByRole('spinbutton');
  await user.clear(input);
  await user.type(input, '5');

  expect(onPageChange).toHaveBeenLastCalledWith(5);

  onPageChange.mockClear();

  // A new filter gives fewer rows. The table moves to the last page and
  // tells the app, so it loads that page.
  rerender(table(15));

  expect(input).toHaveValue('2');
  expect(onPageChange).toHaveBeenCalledTimes(1);
  expect(onPageChange).toHaveBeenLastCalledWith(2);

  rerender(table(15));

  expect(onPageChange).toHaveBeenCalledTimes(1);
});

test('<SmartTable manual /> starts at 0 of 0 before anything loads', () => {
  render(<SmartTable manual items={null} columns={fruitColumns} />);

  expect(screen.getByText(/to/).parentElement).toHaveTextContent('0 to 0 of 0');
});

test('<SmartTable manual /> keeps the last total when the total is NaN', () => {
  const { rerender } = render(
    <SmartTable manual items={fruits} total={30} columns={fruitColumns} />,
  );

  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '1 to 10 of 30',
  );

  // For example `Number(header)` when the header is missing.
  rerender(
    <SmartTable manual items={fruits} total={NaN} columns={fruitColumns} />,
  );

  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '1 to 10 of 30',
  );
});

function LoadingServerTable({
  onPageChange,
}: {
  onPageChange: (page: number) => void;
}) {
  // The app clears the rows while the next page loads, and holds no page
  // state of its own.
  const [loaded, setLoaded] = useState<number | null>(1);
  const many = Array.from({ length: 10 }, (_, i) => ({
    id: i,
    name: `Item ${i}`,
    price: i,
  }));
  return (
    <>
      <button onClick={() => setLoaded(2)}>Load</button>
      <SmartTable
        manual
        items={loaded == null ? null : many}
        total={loaded == null ? undefined : 42}
        columns={fruitColumns}
        onPageChange={(page) => {
          setLoaded(null);
          onPageChange(page);
        }}
      />
    </>
  );
}

test('<SmartTable manual /> keeps the page while the next one loads', async () => {
  const user = userEvent.setup();
  const onPageChange = vi.fn();
  render(<LoadingServerTable onPageChange={onPageChange} />);

  await user.click(screen.getByRole('button', { name: 'Increase' }));

  expect(onPageChange).toHaveBeenLastCalledWith(2);
  expect(screen.getByRole('spinbutton')).toHaveValue('2');

  await user.click(screen.getByRole('button', { name: 'Load' }));

  expect(screen.getByRole('spinbutton')).toHaveValue('2');
  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '11 to 20 of 42',
  );

  await user.click(screen.getByRole('button', { name: 'Increase' }));

  expect(onPageChange).toHaveBeenLastCalledWith(3);
});

function PendingServerTable({
  onPageChange,
}: {
  onPageChange: (page: number) => void;
}) {
  // The app keeps the last rows while the next page loads, and passes no
  // total until it has one.
  const [pending, setPending] = useState(false);
  const rows = Array.from({ length: 10 }, (_, i) => ({
    id: i,
    name: `Item ${i}`,
    price: i,
  }));
  return (
    <>
      <button onClick={() => setPending(false)}>Load</button>
      <SmartTable
        manual
        isPending={pending}
        items={rows}
        total={pending ? undefined : 42}
        columns={fruitColumns}
        onPageChange={(page) => {
          setPending(true);
          onPageChange(page);
        }}
      />
    </>
  );
}

test('<SmartTable manual /> keeps the page while pending with the last rows', async () => {
  const user = userEvent.setup();
  const onPageChange = vi.fn();
  const { container } = render(
    <PendingServerTable onPageChange={onPageChange} />,
  );

  await user.click(screen.getByRole('button', { name: 'Increase' }));

  expect(container.querySelector('td[data-align="center"]')).not.toBeNull();
  expect(screen.getByRole('spinbutton')).toHaveValue('2');

  await user.click(screen.getByRole('button', { name: 'Load' }));

  expect(screen.getByRole('spinbutton')).toHaveValue('2');

  await user.click(screen.getByRole('button', { name: 'Increase' }));

  expect(onPageChange.mock.calls.map(([page]) => page)).toEqual([2, 3]);
});

test('<SmartTable /> sorts a column named like an Object method by its field', () => {
  render(
    <SmartTable
      items={[
        { id: 1, constructor: 'Zoe' },
        { id: 2, constructor: 'Amy' },
      ]}
      columns={[
        {
          id: 'constructor',
          header: 'Name',
          renderCell: (person) => person.constructor,
        },
      ]}
      defaultSortColumns={['constructor']}
    />,
  );

  expect(cellsInColumn(0)).toEqual(['Amy', 'Zoe']);
});

test('<SmartTable /> does not sort again when the parent renders with new columns', async () => {
  const user = userEvent.setup();
  const getCompare = Object.getOwnPropertyDescriptor(
    Intl.Collator.prototype,
    'compare',
  )!.get!;
  let calls = 0;
  const spy = vi.spyOn(Intl.Collator.prototype, 'compare', 'get');
  onTestFinished(() => spy.mockRestore());
  spy.mockImplementation(function (this: Intl.Collator) {
    const compare = getCompare.call(this) as Intl.Collator['compare'];
    return (a: string, b: string) => {
      calls++;
      return compare(a, b);
    };
  });

  function Fruits() {
    const [count, setCount] = useState(0);
    return (
      <>
        <button onClick={() => setCount(count + 1)}>Render {count}</button>
        <SmartTable
          items={fruits}
          defaultSortColumns={['name']}
          // Written inline: new columns on each render.
          columns={[
            {
              id: 'name',
              header: 'Name',
              renderCell: (fruit) => fruit.name,
              sort: (fruit) => fruit.name,
            },
          ]}
        />
      </>
    );
  }
  render(<Fruits />);

  expect(cellsInColumn(0)).toEqual(['Apple', 'Banana', 'Cherry']);
  expect(calls).toBeGreaterThan(0);

  calls = 0;
  await user.click(screen.getByRole('button', { name: 'Render 0' }));

  expect(screen.getByRole('button', { name: 'Render 1' })).toBeInTheDocument();
  expect(cellsInColumn(0)).toEqual(['Apple', 'Banana', 'Cherry']);
  expect(calls).toBe(0);
});

test('<SmartTable /> sorts a sparse list of items', () => {
  // eslint-disable-next-line no-sparse-arrays
  const items = [{ id: 2 }, , { id: 1 }] as { id: number }[];
  render(<SmartTable items={items} defaultSortColumns={['id']} />);

  expect(cellsInColumn(0)).toEqual(['1', '2']);
});

interface Person {
  id: number;
  name: string;
  city: string;
  age: number;
  born: Date;
  tags: string[];
}

const people: Person[] = [
  {
    id: 1,
    name: 'Zoë',
    city: 'Malmö',
    age: 31,
    born: new Date(1995, 0, 1),
    tags: ['x'],
  },
  {
    id: 2,
    name: 'Åse',
    city: 'Oslo',
    age: 42,
    born: new Date(1984, 0, 1),
    tags: ['y'],
  },
  {
    id: 3,
    name: 'Bjørn',
    city: 'Café Town',
    age: 7,
    born: new Date(2019, 0, 1),
    tags: ['z'],
  },
];

const personColumns: SmartTableDefinition<Person>[] = [
  { id: 'name', header: 'Name', renderCell: (p) => p.name },
  { id: 'city', header: 'City', renderCell: (p) => p.city },
  { id: 'age', header: 'Age', renderCell: (p) => p.age },
  { id: 'born', header: 'Born', renderCell: (p) => p.born.getFullYear() },
  { id: 'tags', header: 'Tags', renderCell: (p) => p.tags.join(', ') },
];

// The first cell of each row, or nothing when there is no body.
const names = () =>
  Array.from(
    document.querySelectorAll('tbody tr'),
    (tr) => tr.querySelector('td')!.textContent,
  );

test.each([
  ['cafe', ['Bjørn']],
  ['MALMO', ['Zoë']],
  ['zoe', ['Zoë']],
  ['ase', ['Åse']],
  ['ø', ['Bjørn']],
  ['bjorn', []],
  ['42', ['Åse']],
  ['  oslo ', ['Åse']],
  ['   ', ['Zoë', 'Åse', 'Bjørn']],
  ['', ['Zoë', 'Åse', 'Bjørn']],
])(
  '<SmartTable search="%s" /> ignores case and accents',
  (search, expected) => {
    render(
      <SmartTable items={people} columns={personColumns} search={search} />,
    );

    expect(names()).toEqual(expected);
  },
);

test('<SmartTable /> searches only text and numbers by default', () => {
  const { rerender } = render(
    <SmartTable items={people} columns={personColumns} search="1995" />,
  );

  // Dates and lists are not text: give the column a `search` value.
  expect(names()).toEqual([]);

  rerender(<SmartTable items={people} columns={personColumns} search="y" />);

  expect(names()).toEqual([]);
});

test('<SmartTable /> searches the value a column gives, and leaves out search: false', () => {
  const columns: SmartTableDefinition<Person>[] = [
    { id: 'name', header: 'Name', renderCell: (p) => p.name },
    { id: 'city', header: 'City', renderCell: (p) => p.city, search: false },
    {
      id: 'born',
      header: 'Born',
      renderCell: (p) => p.born.getFullYear(),
      search: (p) => p.born.getFullYear(),
    },
    {
      id: 'tags',
      header: 'Tags',
      renderCell: (p) => p.tags.join(', '),
      search: (p) => (p.tags.includes('y') ? 'Yes' : null),
    },
  ];
  const { rerender } = render(
    <SmartTable items={people} columns={columns} search="oslo" />,
  );

  expect(names()).toEqual([]);

  rerender(<SmartTable items={people} columns={columns} search="2019" />);

  expect(names()).toEqual(['Bjørn']);

  rerender(<SmartTable items={people} columns={columns} search="yes" />);

  expect(names()).toEqual(['Åse']);
});

test('<SmartTable /> does not match across two columns', () => {
  render(
    <SmartTable items={people} columns={personColumns} search="zoëmalmö" />,
  );

  expect(names()).toEqual([]);
});

test('<SmartTable /> searches the columns it makes from the items', () => {
  render(<SmartTable items={fruits} search="cher" />);

  expect(cellsInColumn(1)).toEqual(['Cherry']);
});

test('<SmartTable /> keeps the sort order while searching', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <SmartTable items={people} columns={personColumns} search="o" />,
  );
  await user.click(screen.getByRole('button', { name: /^Age/ }));

  expect(names()).toEqual(['Bjørn', 'Zoë', 'Åse']);

  rerender(<SmartTable items={people} columns={personColumns} search="oe" />);

  expect(names()).toEqual(['Zoë']);

  rerender(<SmartTable items={people} columns={personColumns} search="o" />);

  expect(names()).toEqual(['Bjørn', 'Zoë', 'Åse']);
});

test('<SmartTable /> counts and pages only the rows that match', async () => {
  const user = userEvent.setup();
  const many = Array.from({ length: 40 }, (_, i) => ({
    id: i,
    name: i % 2 ? `Odd ${i}` : `Even ${i}`,
  }));
  const onPageChange = vi.fn();
  const { rerender } = render(
    <SmartTable items={many} onPageChange={onPageChange} />,
  );
  await user.click(screen.getByRole('button', { name: 'Increase' }));
  await user.click(screen.getByRole('button', { name: 'Increase' }));
  await user.click(screen.getByRole('button', { name: 'Increase' }));

  expect(cellsInColumn(0)).toEqual([
    '30',
    '31',
    '32',
    '33',
    '34',
    '35',
    '36',
    '37',
    '38',
    '39',
  ]);

  onPageChange.mockClear();

  // Page 4 is still there with 20 rows, but a new search starts on page 1.
  rerender(
    <SmartTable items={many} onPageChange={onPageChange} search="odd" />,
  );

  expect(cellsInColumn(1)).toHaveLength(10);
  expect(cellsInColumn(1)[0]).toBe('Odd 1');
  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '1 to 10 of 20',
  );
  expect(onPageChange.mock.calls).toEqual([[1]]);

  // Space at the end is not a new search, so the page stays.
  await user.click(screen.getByRole('button', { name: 'Increase' }));
  rerender(
    <SmartTable items={many} onPageChange={onPageChange} search="odd " />,
  );

  expect(cellsInColumn(1)[0]).toBe('Odd 21');
});

test('<SmartTable /> asks the app to go to page 1 when it holds the page', () => {
  const onPageChange = vi.fn();
  const many = Array.from({ length: 40 }, (_, i) => ({ id: i, n: i }));
  const { rerender } = render(
    <SmartTable items={many} page={3} onPageChange={onPageChange} />,
  );

  rerender(
    <SmartTable items={many} page={3} onPageChange={onPageChange} search="1" />,
  );

  expect(onPageChange.mock.calls).toEqual([[1]]);
});

test('<SmartTable /> shows the empty state when no row matches', () => {
  render(
    <SmartTable
      items={people}
      columns={personColumns}
      search="nobody"
      renderEmpty={({ numColumns }) => (
        <tr>
          <td colSpan={numColumns}>No match</td>
        </tr>
      )}
    />,
  );

  expect(screen.getByRole('cell', { name: 'No match' })).toHaveAttribute(
    'colspan',
    '5',
  );
});

test('<SmartTable /> finds a row again after its values change', () => {
  const person = { id: 1, name: 'Anna' };
  const { rerender } = render(<SmartTable items={[person]} search="anna" />);

  expect(cellsInColumn(1)).toEqual(['Anna']);

  // The same object with a new value, in a new list.
  person.name = 'Berit';
  rerender(<SmartTable items={[person]} search="anna" />);

  expect(names()).toEqual([]);

  rerender(<SmartTable items={[person]} search="berit" />);

  expect(cellsInColumn(1)).toEqual(['Berit']);
});

test('<SmartTable /> makes the search text of a row once while the user types', () => {
  const columns: SmartTableDefinition<Person>[] = [
    { id: 'name', header: 'Name', renderCell: (p) => p.name },
  ];
  const queries = ['a', 'as', 'ase'];
  // The rows made ready for search, without the search text itself.
  const rowTexts = () =>
    vi
      .mocked(searchText)
      .mock.calls.map(([text]) => text)
      .filter((text) => !queries.includes(text));

  const { rerender } = render(
    <SmartTable items={people} columns={columns} search="" />,
  );
  vi.mocked(searchText).mockClear();
  rerender(<SmartTable items={people} columns={columns} search="a" />);

  expect(rowTexts()).toEqual(['Zoë', 'Åse', 'Bjørn']);

  // The next key uses the texts it has.
  vi.mocked(searchText).mockClear();
  rerender(<SmartTable items={people} columns={columns} search="as" />);

  expect(rowTexts()).toEqual([]);
  expect(names()).toEqual(['Åse']);

  // Only a row with a new value is made ready again.
  vi.mocked(searchText).mockClear();
  const changed = [people[0], { ...people[1], name: 'Åsa' }, people[2]];
  rerender(<SmartTable items={changed} columns={columns} search="ase" />);

  expect(rowTexts()).toEqual(['Åsa']);
  expect(names()).toEqual([]);
});

test('<SmartTable /> only matches a text on two lines inside one column', () => {
  const items = [
    { id: 1, name: 'Iris', city: 'Oslo' },
    { id: 2, name: 'Iris\nOslo', city: 'Bergen' },
  ];
  render(<SmartTable items={items} search={'iris\noslo'} />);

  expect(names()).toEqual(['2']);
});

test('<SmartTable /> lower-cases the search in the language of LocaleProvider', () => {
  const items = [
    { id: 1, name: 'IRA' },
    { id: 2, name: 'Bo' },
  ];
  const { rerender } = render(<SmartTable items={items} search="i" />);

  // English without a LocaleProvider, also on a Turkish machine.
  expect(names()).toEqual(['1']);

  // In Turkish, `I` in lower case is `ı`.
  rerender(
    <LocaleProvider locale="tr">
      <SmartTable items={items} search="i" />
    </LocaleProvider>,
  );

  expect(names()).toEqual([]);

  rerender(
    <LocaleProvider locale="tr">
      <SmartTable items={items} search="ı" />
    </LocaleProvider>,
  );

  expect(names()).toEqual(['1']);

  // A tag that Intl does not know lower-cases as English, not in the
  // language of the machine.
  vi.mocked(searchText).mockClear();
  rerender(
    <LocaleProvider locale="sma">
      <SmartTable items={items} search="i" />
    </LocaleProvider>,
  );

  expect(names()).toEqual(['1']);
  expect(searchText).toHaveBeenCalledWith('i', 'en');
});

test('<SmartTable /> finds İstanbul with istanbul in Turkish', () => {
  const items = [
    { id: 1, name: 'İstanbul' },
    // The same name with the dot as a mark of its own.
    { id: 2, name: 'I\u0307stanbul' },
    { id: 3, name: 'Izmir' },
  ];
  const { rerender } = render(
    <LocaleProvider locale="tr">
      <SmartTable items={items} search="istanbul" />
    </LocaleProvider>,
  );

  expect(names()).toEqual(['1', '2']);

  rerender(
    <LocaleProvider locale="tr">
      <SmartTable items={items} search="ıstanbul" />
    </LocaleProvider>,
  );

  expect(names()).toEqual([]);

  // In English too.
  rerender(<SmartTable items={items} search="istanbul" />);

  expect(names()).toEqual(['1', '2']);
});

test('<SmartTable /> does not ask for page 1 when it turns on manual', () => {
  const onPageChange = vi.fn();
  const many = Array.from({ length: 100 }, (_, i) => ({ id: i, n: i }));
  const { rerender } = render(
    <SmartTable items={many} page={3} onPageChange={onPageChange} search="1" />,
  );

  rerender(
    <SmartTable
      manual
      items={many.slice(20, 30)}
      total={100}
      page={3}
      onPageChange={onPageChange}
      search="1"
    />,
  );
  // And back, with the same search.
  rerender(
    <SmartTable items={many} page={3} onPageChange={onPageChange} search="1" />,
  );

  expect(onPageChange).not.toHaveBeenCalled();
});

test('<SmartTable manual /> leaves search to the server', () => {
  const onPageChange = vi.fn();
  const { rerender } = render(
    <SmartTable
      manual
      items={fruits}
      total={42}
      page={3}
      onPageChange={onPageChange}
    />,
  );
  rerender(
    <SmartTable
      manual
      items={fruits}
      total={42}
      page={3}
      onPageChange={onPageChange}
      search="apple"
    />,
  );

  expect(cellsInColumn(1)).toEqual(['Banana', 'Apple', 'Cherry']);
  expect(onPageChange).not.toHaveBeenCalled();
});

test('<TableContainer /> adds tabIndex={0} only when horizontally scrollable, unless overridden', () => {
  let resizeCallback: ResizeObserverCallback | undefined;
  const originalResizeObserver = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    constructor(cb: ResizeObserverCallback) {
      resizeCallback = cb;
    }

    observe() {}
    unobserve() {}
    disconnect() {}
  };

  let scrollWidthValue = 300;
  const clientWidthValue = 300;
  const scrollWidth = vi
    .spyOn(HTMLElement.prototype, 'scrollWidth', 'get')
    .mockImplementation(() => scrollWidthValue);
  const clientWidth = vi
    .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
    .mockImplementation(() => clientWidthValue);

  try {
    // Empty container covers the no-firstElementChild branch.
    const { container: emptyContainer } = render(<TableContainer />);

    expect(emptyContainer.firstElementChild).not.toHaveAttribute('tabindex');

    const { container, rerender } = render(
      <TableContainer>
        <table>
          <tbody>
            <tr>
              <td>Cell</td>
            </tr>
          </tbody>
        </table>
      </TableContainer>,
    );
    const wrapper = container.firstElementChild as HTMLElement;

    expect(wrapper).not.toHaveAttribute('tabindex');

    // Overflow appears after resize -> tabIndex={0} is added.
    scrollWidthValue = 600;
    act(() => {
      resizeCallback?.([], {} as ResizeObserver);
    });

    expect(wrapper).toHaveAttribute('tabindex', '0');

    // Overflow goes away after resize -> tabIndex is removed.
    scrollWidthValue = 300;
    act(() => {
      resizeCallback?.([], {} as ResizeObserver);
    });

    expect(wrapper).not.toHaveAttribute('tabindex');

    // Explicit tabIndex overrides automatic detection.
    rerender(
      <TableContainer tabIndex={-1}>
        <table>
          <tbody>
            <tr>
              <td>Cell</td>
            </tr>
          </tbody>
        </table>
      </TableContainer>,
    );

    expect(wrapper).toHaveAttribute('tabindex', '-1');
  } finally {
    globalThis.ResizeObserver = originalResizeObserver;
    scrollWidth.mockRestore();
    clientWidth.mockRestore();
  }
});

describe('layout', () => {
  const cardColumns: SmartTableDefinition<Fruit>[] = [
    { id: 'name', header: 'Name', renderCell: (fruit) => fruit.name },
    { id: 'price', header: 2026, renderCell: (fruit) => fruit.price },
    {
      id: 'icon',
      header: <span aria-label="Icon">★</span>,
      label: 'Favorite',
      renderCell: () => 'yes',
    },
    {
      id: 'actions',
      header: <span className="dmk-visually-hidden">Actions</span>,
      sort: false,
      renderCell: (fruit) => <button>Edit {fruit.name}</button>,
    },
  ];
  const labels = () =>
    Array.from(screen.getAllByRole('row')[1].querySelectorAll('td'), (cell) =>
      cell.getAttribute('data-label'),
    );

  it('labels the cells of cards with the text of the header', () => {
    render(
      <SmartTable
        caption="Fruits"
        layout="cards"
        items={fruits}
        columns={cardColumns}
      />,
    );

    // An element header gets its `label`, or no label at all.
    expect(labels()).toEqual(['Name', '2026', 'Favorite', null]);
  });

  it('labels the cells when some screen sizes show cards', () => {
    render(
      <SmartTable
        caption="Fruits"
        layout={['table', 'cards', 'table']}
        items={fruits}
        columns={cardColumns}
      />,
    );

    expect(labels()).toEqual(['Name', '2026', 'Favorite', null]);
  });

  it('leaves the HTML of a table without cards as it was', () => {
    const { container } = render(
      <SmartTable
        caption="Fruits"
        layout={['table', 'table', 'table']}
        items={fruits}
        columns={cardColumns}
      />,
    );

    expect(labels()).toEqual([null, null, null, null]);

    const table = container.querySelector('table')!;

    expect(table.getAttribute('style')).toBeNull();
    // Only the table's own class, so none of the card CSS.
    expect(table.classList).toHaveLength(1);
  });

  it('switches per screen size in CSS, and keeps the style of the app', () => {
    const { container } = render(
      <Table
        caption="Fruits"
        layout={['cards', 'table', 'table']}
        style={{ color: 'red' }}
        className="mine"
        items={fruits}
        renderHeaderRow={header}
        renderRow={(fruit) => (
          <tr key={fruit.id}>
            <td>{fruit.name}</td>
          </tr>
        )}
      />,
    );
    const table = container.querySelector('table')!;

    expect(table.style.color).toBe('red');
    expect(table.style.getPropertyValue('--dmk-table-cards-if-true')).toBe(
      'var(--dmk-bp-0, var(--dmk-invalid)) var(--dmk-bp-1,) var(--dmk-bp-2,)',
    );
    expect(table).toHaveClass('mine');
    expect(table.classList).toHaveLength(3);
  });

  it('needs no style for cards on every screen', () => {
    const { container } = render(
      <Table
        caption="Fruits"
        layout={['cards', 'cards', 'cards']}
        items={fruits}
        renderHeaderRow={header}
        renderRow={(fruit) => (
          <tr key={fruit.id}>
            <td>{fruit.name}</td>
          </tr>
        )}
      />,
    );
    const table = container.querySelector('table')!;

    expect(table.getAttribute('style')).toBeNull();
    expect(table.classList).toHaveLength(2);
  });
});
