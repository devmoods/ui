import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef, useState } from 'react';

import {
  SmartTable,
  type SmartTableDefinition,
  Table,
  TableContainer,
} from './Table';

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

const footer = ({ numColumns }: { numColumns: number }) => (
  <tr>
    <td colSpan={numColumns}>Footer</td>
  </tr>
);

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

const cellsInColumn = (index: number) =>
  within(screen.getAllByRole('rowgroup')[1])
    .getAllByRole('row')
    .map((tr) => within(tr).getAllByRole('cell')[index].textContent);

test('<TableContainer /> preserves className and toggles tabIndex={0} on horizontal overflow unless overridden', () => {
  const classed = render(
    <TableContainer className="mine" data-testid="container" />,
  );
  const containerEl = screen.getByTestId('container');
  expect(containerEl).toHaveClass('mine');
  expect(containerEl.className.split(' ')).toHaveLength(2);
  classed.unmount();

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
    const empty = render(<TableContainer />);
    expect(empty.container.firstElementChild).not.toHaveAttribute('tabindex');
    empty.unmount();

    const { container, rerender, unmount } = render(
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
    unmount();
  } finally {
    globalThis.ResizeObserver = originalResizeObserver;
    scrollWidth.mockRestore();
    clientWidth.mockRestore();
  }
});

test('<Table /> renders header, rows, ref, caption, and className', () => {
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

test('<Table /> handles empty, pending, and null item states with footer', () => {
  const renderEmpty = vi.fn(({ numColumns }: { numColumns: number }) => (
    <tr>
      <td colSpan={numColumns}>Nothing here</td>
    </tr>
  ));
  const empty = render(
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
  empty.unmount();

  const pending = render(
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
      renderFooter={footer}
    />,
  );
  expect(screen.queryByText('Nothing here')).toBeNull();
  const spinnerCell = pending.container.querySelector(
    'td[data-align="center"]',
  );
  expect(spinnerCell).toHaveAttribute('colspan', '2');
  expect(spinnerCell?.querySelector('svg, [role="progressbar"], *')).not.toBe(
    null,
  );
  expect(screen.getByRole('cell', { name: 'Footer' })).toHaveAttribute(
    'colspan',
    '2',
  );
  pending.unmount();

  const renderEmptyForNull = vi.fn(() => null);
  const nullItems = render(
    <Table
      items={null}
      renderHeaderRow={header}
      renderRow={row}
      renderEmpty={renderEmptyForNull}
    />,
  );
  expect(screen.getAllByRole('row')).toHaveLength(1);
  expect(renderEmptyForNull).not.toHaveBeenCalled();
  nullItems.unmount();
});

test('<Table /> computes column count from colSpan, rowSpan, missing header, and explicit numColumns', () => {
  const spanHeader = render(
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
  expect(
    spanHeader.container.querySelector('td[data-align="center"]'),
    'pending spinner uses colSpan+rowSpan count',
  ).toHaveAttribute('colspan', '4');
  expect(
    screen.getByRole('cell', { name: 'Footer' }),
    'footer uses colSpan+rowSpan count',
  ).toHaveAttribute('colspan', '4');
  spanHeader.unmount();

  const carriedRowSpan = render(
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
  expect(
    screen.getByRole('cell', { name: 'Footer' }),
    'rowSpan carried into wider row',
  ).toHaveAttribute('colspan', '4');
  carriedRowSpan.unmount();

  const noHeader = render(
    <Table
      items={[]}
      renderHeaderRow={() => null}
      renderRow={row}
      renderFooter={footer}
    />,
  );
  expect(
    screen.getByRole('cell', { name: 'Footer' }),
    'no header row gives 0 columns',
  ).toHaveAttribute('colspan', '0');
  noHeader.unmount();

  const explicit = render(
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
  expect(
    screen.getByRole('cell', { name: 'Nothing here' }),
    'explicit numColumns wins',
  ).toHaveAttribute('colspan', '5');
  explicit.unmount();
});

test('<Table /> recounts header columns only when header structure or colSpan changes', async () => {
  const threeColumns = () => (
    <tr>
      <th>Name</th>
      <th>Price</th>
      <th>Stock</th>
    </tr>
  );
  const { rerender, unmount } = render(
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
  try {
    rerender(
      <Table
        items={fruits.slice(0, 1)}
        renderHeaderRow={header}
        renderRow={row}
        renderFooter={footer}
      />,
    );
    expect(rows).not.toHaveBeenCalled();
  } finally {
    rows.mockRestore();
  }

  rerender(
    <Table
      items={fruits}
      renderHeaderRow={threeColumns}
      renderRow={row}
      renderFooter={footer}
    />,
  );
  await waitFor(() => expect(footerCell).toHaveAttribute('colspan', '3'));
  unmount();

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
  const spanRender = render(
    <Table
      items={fruits}
      renderHeaderRow={spanHeader(1)}
      renderRow={row}
      renderFooter={footer}
    />,
  );
  const spanFooter = screen.getByRole('cell', { name: 'Footer' });
  expect(spanFooter).toHaveAttribute('colspan', '2');

  spanRender.rerender(
    <Table
      items={fruits}
      renderHeaderRow={spanHeader(3)}
      renderRow={row}
      renderFooter={footer}
    />,
  );
  await waitFor(() => expect(spanFooter).toHaveAttribute('colspan', '4'));
  spanRender.unmount();
});

test('<SmartTable /> makes columns from item keys and supports sorting', async () => {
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

test('<SmartTable /> renders custom columns with widths, alignment, sort disabling, and default field sorting', async () => {
  const user = userEvent.setup();
  const custom = render(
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
  custom.unmount();

  const aligned = render(<SmartTable items={fruits} columns={fruitColumns} />);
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
  aligned.unmount();
});

test('<SmartTable /> paginates items and applies defaultSortColumns and limits', async () => {
  const user = userEvent.setup();
  const many15 = Array.from({ length: 15 }, (_, i) => ({ id: i, n: i }));
  const paged = render(<SmartTable items={many15} />);

  expect(cellsInColumn(1)).toHaveLength(10);
  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '1 to 10 of 15',
  );

  await user.click(screen.getByRole('button', { name: 'Increase' }));
  expect(cellsInColumn(1)).toEqual(['10', '11', '12', '13', '14']);
  paged.unmount();

  const onSortChange = vi.fn();
  const many30 = Array.from({ length: 30 }, (_, i) => ({ id: i, n: i }));
  const withDefaults = render(
    <SmartTable
      items={many30}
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
  withDefaults.unmount();
});

test('<SmartTable /> avoids re-sorting on page changes or inline column re-renders', async () => {
  const user = userEvent.setup();
  const many = Array.from({ length: 15 }, (_, i) => ({ id: i, n: 15 - i }));
  const sort = vi.fn((item: { n: number }) => item.n);
  const columns = [
    { id: 'n', header: 'N', renderCell: (item: { n: number }) => item.n, sort },
  ];
  const paged = render(<SmartTable items={many} columns={columns} />);
  await user.click(screen.getByRole('button', { name: /^N/ }));
  sort.mockClear();

  await user.click(screen.getByRole('button', { name: 'Increase' }));
  expect(cellsInColumn(0)).toEqual(['11', '12', '13', '14', '15']);
  expect(sort).not.toHaveBeenCalled();
  paged.unmount();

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
  const inline = render(<Fruits />);
  expect(cellsInColumn(0)).toEqual(['Apple', 'Banana', 'Cherry']);
  expect(calls).toBeGreaterThan(0);

  calls = 0;
  await user.click(screen.getByRole('button', { name: 'Render 0' }));
  expect(screen.getByRole('button', { name: 'Render 1' })).toBeInTheDocument();
  expect(cellsInColumn(0)).toEqual(['Apple', 'Banana', 'Cherry']);
  expect(calls).toBe(0);
  inline.unmount();
});

test('<SmartTable /> handles stable row keys without ids, Object method column names, and sparse arrays', () => {
  const consoleError = vi.spyOn(console, 'error');
  onTestFinished(() => consoleError.mockRestore());

  // Items with no id keep stable keys across reorders.
  const noIdItems = [{ name: 'a' }, { name: 'b' }];
  const noId = render(<SmartTable items={noIdItems} />);
  expect(cellsInColumn(0)).toEqual(['a', 'b']);
  const [rowA] = screen.getAllByRole('row').slice(1);
  noId.rerender(<SmartTable items={noIdItems.slice().reverse()} />);
  expect(cellsInColumn(0)).toEqual(['b', 'a']);
  expect(screen.getAllByRole('row')[2]).toBe(rowA);
  noId.unmount();

  // Items with null/undefined/0 ids keep stable keys across reorders.
  const nullableItems: { id?: number | null; name: string }[] = [
    { id: undefined, name: 'a' },
    { id: undefined, name: 'b' },
    { id: null, name: 'c' },
    { id: null, name: 'd' },
    { id: 0, name: 'e' },
  ];
  const nameCols: SmartTableDefinition<(typeof nullableItems)[number]>[] = [
    { id: 'name', header: 'Name', renderCell: (item) => item.name },
  ];
  const nullable = render(
    <SmartTable items={nullableItems} columns={nameCols} />,
  );
  expect(cellsInColumn(0)).toEqual(['a', 'b', 'c', 'd', 'e']);
  const [first, , third] = screen.getAllByRole('row').slice(1);
  nullable.rerender(
    <SmartTable items={nullableItems.slice().reverse()} columns={nameCols} />,
  );
  expect(cellsInColumn(0)).toEqual(['e', 'd', 'c', 'b', 'a']);
  expect(screen.getAllByRole('row')[5]).toBe(first);
  expect(screen.getAllByRole('row')[3]).toBe(third);
  nullable.unmount();

  // A row without id does not collide with real string ids like `row-N`.
  const mixedItems: { id?: string; name: string }[] = [
    { name: 'draft' },
    ...Array.from({ length: 100 }, (_, i) => ({
      id: `row-${i}`,
      name: `saved ${i}`,
    })),
  ];
  const mixedCols: SmartTableDefinition<(typeof mixedItems)[number]>[] = [
    {
      id: 'name',
      header: 'Name',
      renderCell: (item) => item.name,
      sort: false,
    },
  ];
  const mixed = render(
    <SmartTable items={mixedItems} columns={mixedCols} limits={[200]} />,
  );
  expect(cellsInColumn(0)).toHaveLength(101);
  mixed.unmount();

  expect(consoleError).not.toHaveBeenCalled();

  // Sorts a column named like an Object method by its field.
  const objectMethod = render(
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
  objectMethod.unmount();

  // Sorts a sparse list of items.
  // eslint-disable-next-line no-sparse-arrays
  const sparseItems = [{ id: 2 }, , { id: 1 }] as { id: number }[];
  const sparse = render(
    <SmartTable items={sparseItems} defaultSortColumns={['id']} />,
  );
  expect(cellsInColumn(0)).toEqual(['1', '2']);
  sparse.unmount();
});

test('<SmartTable /> forwards table props and handles null, empty, pending, and pre-sorted empty states', () => {
  const ref = createRef<HTMLTableElement>();
  const withProps = render(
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
  withProps.unmount();

  const pending = render(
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
  expect(
    pending.container.querySelector('td[data-align="center"]'),
  ).toHaveAttribute('colspan', '3');
  pending.unmount();

  const nullWithEmpty = render(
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
  nullWithEmpty.unmount();

  const nullNoColumns = render(<SmartTable items={null} />);
  expect(screen.queryAllByRole('columnheader')).toHaveLength(0);
  expect(screen.getByText(/to/).parentElement).toHaveTextContent('of 0');
  nullNoColumns.unmount();

  const nullSorted = render(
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
  nullSorted.unmount();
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

test('<SmartTable manual /> delegates sorting/paging and handles missing, NaN, and shrinking totals', async () => {
  const user = userEvent.setup();
  const onFetch = vi.fn();
  const server = render(<ServerTable onFetch={onFetch} />);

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
    await screen.findByRole('menuitemcheckbox', { name: '50 per page' }),
  );
  expect(onFetch).toHaveBeenLastCalledWith({
    sort: ['name'],
    page: 1,
    limit: 50,
  });
  server.unmount();

  // Starts at 0 of 0 before anything loads.
  const initialNull = render(
    <SmartTable manual items={null} columns={fruitColumns} />,
  );
  expect(screen.getByText(/to/).parentElement).toHaveTextContent('0 to 0 of 0');
  initialNull.unmount();

  // Counts items when no total is given, and keeps last count while loading.
  const noTotal = render(
    <SmartTable manual items={fruits} columns={fruitColumns} />,
  );
  expect(screen.getByText(/to/).parentElement).toHaveTextContent('1 to 3 of 3');
  noTotal.rerender(<SmartTable manual items={null} columns={fruitColumns} />);
  expect(screen.getByText(/to/).parentElement).toHaveTextContent('1 to 3 of 3');
  noTotal.unmount();

  // Keeps the last total when the total is NaN (e.g. missing header).
  const nanTotal = render(
    <SmartTable manual items={fruits} total={30} columns={fruitColumns} />,
  );
  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '1 to 10 of 30',
  );
  nanTotal.rerender(
    <SmartTable manual items={fruits} total={NaN} columns={fruitColumns} />,
  );
  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '1 to 10 of 30',
  );
  nanTotal.unmount();

  // Reports the page when a smaller total moves it.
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
  const shrinking = render(table(100));
  const input = screen.getByRole('spinbutton');
  await user.clear(input);
  await user.type(input, '5');
  expect(onPageChange).toHaveBeenLastCalledWith(5);
  onPageChange.mockClear();

  shrinking.rerender(table(15));
  expect(input).toHaveValue('2');
  expect(onPageChange).toHaveBeenCalledTimes(1);
  expect(onPageChange).toHaveBeenLastCalledWith(2);

  shrinking.rerender(table(15));
  expect(onPageChange).toHaveBeenCalledTimes(1);
  shrinking.unmount();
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

test('<SmartTable manual /> preserves current page while loading next page with null items or pending state', async () => {
  const user = userEvent.setup();
  const onLoadPageChange = vi.fn();
  const loading = render(
    <LoadingServerTable onPageChange={onLoadPageChange} />,
  );

  await user.click(screen.getByRole('button', { name: 'Increase' }));
  expect(onLoadPageChange).toHaveBeenLastCalledWith(2);
  expect(screen.getByRole('spinbutton')).toHaveValue('2');

  await user.click(screen.getByRole('button', { name: 'Load' }));
  expect(screen.getByRole('spinbutton')).toHaveValue('2');
  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '11 to 20 of 42',
  );

  await user.click(screen.getByRole('button', { name: 'Increase' }));
  expect(onLoadPageChange).toHaveBeenLastCalledWith(3);
  loading.unmount();

  const onPendingPageChange = vi.fn();
  const pending = render(
    <PendingServerTable onPageChange={onPendingPageChange} />,
  );

  await user.click(screen.getByRole('button', { name: 'Increase' }));
  expect(
    pending.container.querySelector('td[data-align="center"]'),
  ).not.toBeNull();
  expect(screen.getByRole('spinbutton')).toHaveValue('2');

  await user.click(screen.getByRole('button', { name: 'Load' }));
  expect(screen.getByRole('spinbutton')).toHaveValue('2');

  await user.click(screen.getByRole('button', { name: 'Increase' }));
  expect(onPendingPageChange.mock.calls.map(([page]) => page)).toEqual([2, 3]);
  pending.unmount();
});
