import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

import { SmartTable, Table, TableContainer } from './Table';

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

  await user.click(screen.getByRole('columnheader', { name: /name/ }));
  expect(cellsInColumn(1)).toEqual(['Apple', 'Banana', 'Cherry']);

  await user.click(screen.getByRole('columnheader', { name: /name/ }));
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
          sort: undefined as never,
        },
      ]}
    />,
  );

  expect(screen.getByRole('cell', { name: 'BANANA' })).toHaveStyle({
    width: '70%',
  });
  expect(screen.getByRole('cell', { name: '$3' }).style.width).toBe('');

  // A column without a sort function sorts by the field with its id.
  await user.click(screen.getByRole('columnheader', { name: /Price/ }));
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
  await user.click(screen.getByRole('columnheader', { name: /N/ }));
  sort.mockClear();

  await user.click(screen.getByRole('button', { name: 'Increase' }));

  expect(cellsInColumn(0)).toEqual(['11', '12', '13', '14', '15']);
  expect(sort).not.toHaveBeenCalled();
});

test('<SmartTable /> gives each row its own key when items have no id', () => {
  const consoleError = vi.spyOn(console, 'error');
  render(<SmartTable items={[{ name: 'a' }, { name: 'b' }]} />);

  expect(cellsInColumn(0)).toEqual(['a', 'b']);
  expect(consoleError).not.toHaveBeenCalled();
  consoleError.mockRestore();
});

test('<SmartTable /> renders without items', () => {
  render(<SmartTable items={null} />);

  expect(screen.queryAllByRole('columnheader')).toHaveLength(0);
  expect(screen.getByText(/to/).parentElement).toHaveTextContent('of 0');
});
