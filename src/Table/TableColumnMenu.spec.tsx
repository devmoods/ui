import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';

import { SmartTable, type SmartTableDefinition } from './Table';
import { TableColumnMenu } from './TableColumnMenu';

import { LocaleProvider } from '../LocaleProvider';

interface Fruit {
  id: number;
  name: string;
  color: string;
  price: number;
}

const fruits: Fruit[] = [
  { id: 1, name: 'Banana', color: 'Yellow', price: 3 },
  { id: 2, name: 'Apple', color: 'Red', price: 5 },
  { id: 3, name: 'Cherry', color: 'Dark red', price: 1 },
];

const columns: SmartTableDefinition<Fruit>[] = [
  {
    id: 'name',
    header: 'Name',
    hideable: false,
    renderCell: (fruit) => fruit.name,
  },
  { id: 'color', header: 'Color', renderCell: (fruit) => fruit.color },
  { id: 'price', header: 'Price', renderCell: (fruit) => fruit.price },
];

const headers = () =>
  screen.getAllByRole('columnheader').map((th) => th.textContent?.trim());

const firstRowCells = () =>
  within(screen.getAllByRole('row')[1]!)
    .getAllByRole('cell')
    .map((td) => td.textContent?.trim());

// The first cell of each row between the header and the pagination.
const names = () =>
  screen
    .getAllByRole('row')
    .slice(1, -1)
    .map((tr) => within(tr).getAllByRole('cell')[0]!.textContent);

function Fruits({
  initial = [],
  onChange,
}: {
  initial?: string[];
  onChange?: (hidden: string[]) => void;
}) {
  const [hidden, setHidden] = useState(initial);
  return (
    <>
      <TableColumnMenu
        columns={columns}
        hiddenColumns={hidden}
        onHiddenColumnsChange={(ids) => {
          onChange?.(ids);
          setHidden(ids);
        }}
      />
      <SmartTable items={fruits} columns={columns} hiddenColumns={hidden} />
    </>
  );
}

test('<SmartTable hiddenColumns /> leaves out the hidden columns', () => {
  render(
    <SmartTable items={fruits} columns={columns} hiddenColumns={['color']} />,
  );

  expect(headers()).toEqual(['Name', 'Price']);
  expect(firstRowCells()).toEqual(['Banana', '3']);
});

test('<SmartTable hiddenColumns /> keeps columns that can not be hidden, and ignores unknown ids', () => {
  render(
    <SmartTable
      items={fruits}
      columns={columns}
      hiddenColumns={['name', 'gone', 'price']}
    />,
  );

  expect(headers()).toEqual(['Name', 'Color']);
});

test('<SmartTable hiddenColumns /> hides columns it makes from the items', () => {
  render(<SmartTable items={fruits} hiddenColumns={['id', 'price']} />);

  expect(headers()).toEqual(['name', 'color']);
});

test('<SmartTable hiddenColumns /> does not search hidden columns', () => {
  const { rerender } = render(
    <SmartTable items={fruits} columns={columns} search="red" />,
  );

  expect(names()).toEqual(['Apple', 'Cherry']);

  rerender(
    <SmartTable
      items={fruits}
      columns={columns}
      search="red"
      hiddenColumns={['color']}
    />,
  );

  expect(names()).toEqual([]);
});

test('<SmartTable hiddenColumns /> keeps the sort of a hidden column', () => {
  // `value` is not a field of the rows, so only the column's own `sort`
  // can sort by it: the most expensive first.
  const valueColumns: SmartTableDefinition<Fruit>[] = [
    ...columns,
    {
      id: 'value',
      header: 'Value',
      renderCell: (fruit) => fruit.price * 10,
      sort: (fruit) => -fruit.price,
    },
  ];
  const props = {
    columns: valueColumns,
    defaultSortColumns: ['value'],
  };
  const { rerender } = render(<SmartTable items={fruits} {...props} />);

  expect(names()).toEqual(['Apple', 'Banana', 'Cherry']);

  rerender(<SmartTable items={fruits} {...props} hiddenColumns={['value']} />);

  expect(headers()).toEqual(['Name', 'Color', 'Price']);
  expect(names()).toEqual(['Apple', 'Banana', 'Cherry']);

  // New rows while the column is hidden are sorted by it too.
  rerender(
    <SmartTable
      items={[...fruits, { id: 4, name: 'Mango', color: 'Orange', price: 4 }]}
      {...props}
      hiddenColumns={['value']}
    />,
  );

  expect(names()).toEqual(['Apple', 'Mango', 'Banana', 'Cherry']);
});

test('<SmartTable hiddenColumns /> shows the first column when all are hidden', () => {
  // A saved choice hid Color and Price. Then the app removed Name, the
  // only column that was left.
  render(
    <SmartTable
      items={fruits}
      columns={columns.slice(1)}
      hiddenColumns={['color', 'price']}
      renderFooter={({ numColumns }) => (
        <tr>
          <td data-testid="footer" colSpan={numColumns} />
        </tr>
      )}
    />,
  );

  expect(headers()).toEqual(['Color']);
  expect(firstRowCells()).toEqual(['Yellow']);
  expect(screen.getByTestId('footer')).toHaveAttribute('colspan', '1');
});

// Holds the page and the hidden columns, like an app.
function SearchPages({
  search = 'red',
  onPageChange,
}: {
  search?: string;
  onPageChange: (page: number) => void;
}) {
  const [page, setPage] = useState(2);
  const [hidden, setHidden] = useState<string[]>([]);
  const items: Fruit[] = [
    { id: 1, name: 'Red apple', color: 'Red', price: 5 },
    { id: 2, name: 'Cherry', color: 'Red', price: 1 },
  ];
  return (
    <>
      <button type="button" onClick={() => setHidden(['color'])}>
        Hide color
      </button>
      <SmartTable
        items={items}
        columns={columns}
        search={search}
        hiddenColumns={hidden}
        limits={[1]}
        page={page}
        onPageChange={(next) => {
          onPageChange(next);
          setPage(next);
        }}
      />
    </>
  );
}

test('<SmartTable hiddenColumns /> goes back to page 1 when hiding a column changes a search', async () => {
  const user = userEvent.setup();
  const onPageChange = vi.fn();
  render(<SearchPages onPageChange={onPageChange} />);

  expect(names()).toEqual(['Cherry']);

  await user.click(screen.getByRole('button', { name: 'Hide color' }));

  expect(onPageChange).toHaveBeenCalledWith(1);
  expect(names()).toEqual(['Red apple']);
});

test('<SmartTable hiddenColumns /> keeps the page when a column is hidden without a search', async () => {
  const user = userEvent.setup();
  const onPageChange = vi.fn();
  render(<SearchPages search="" onPageChange={onPageChange} />);

  expect(names()).toEqual(['Cherry']);

  await user.click(screen.getByRole('button', { name: 'Hide color' }));

  expect(onPageChange).not.toHaveBeenCalled();
  expect(names()).toEqual(['Cherry']);
});

test('<SmartTable search /> keeps the page when the rows load or refresh', () => {
  const onPageChange = vi.fn();
  const rows = [
    { id: 1, name: 'Apple' },
    { id: 2, name: 'Apricot' },
  ];
  // Columns made from the items, so there are none while they load.
  const props = { search: 'ap', limits: [1], page: 2, onPageChange };
  const { rerender } = render(<SmartTable items={null} {...props} />);

  rerender(<SmartTable items={rows} {...props} />);

  expect(names()).toEqual(['2']);

  rerender(<SmartTable items={null} {...props} />);
  rerender(<SmartTable items={[...rows]} {...props} />);

  expect(names()).toEqual(['2']);
  expect(onPageChange).not.toHaveBeenCalled();

  // Hiding a searched column is still a new search.
  rerender(<SmartTable items={rows} {...props} hiddenColumns={['id']} />);

  expect(onPageChange).toHaveBeenCalledWith(1);
});

test('<SmartTable manual hiddenColumns /> keeps the page', () => {
  const onPageChange = vi.fn();
  const props = {
    items: fruits.slice(1, 2),
    columns,
    manual: true,
    total: 3,
    limits: [1],
    page: 2,
    search: 'red',
    onPageChange,
  };
  const { rerender } = render(<SmartTable {...props} />);
  rerender(<SmartTable {...props} hiddenColumns={['color']} />);

  expect(onPageChange).not.toHaveBeenCalled();
});

test('<TableColumnMenu /> shows and hides columns, and stays open', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Fruits onChange={onChange} />);

  await user.click(screen.getByRole('button', { name: 'Columns' }));
  const menu = await screen.findByRole('menu');

  // A column that can not be hidden is not in the menu.
  expect(
    within(menu)
      .getAllByRole('menuitemcheckbox')
      .map((item) => item.textContent?.trim()),
  ).toEqual(['Color', 'Price']);

  const color = within(menu).getByRole('menuitemcheckbox', { name: 'Color' });

  expect(color).toHaveAttribute('aria-checked', 'true');

  await user.click(color);

  expect(onChange).toHaveBeenLastCalledWith(['color']);
  expect(headers()).toEqual(['Name', 'Price']);
  expect(color).toHaveAttribute('aria-checked', 'false');
  expect(menu).toBeVisible();

  await user.click(color);

  expect(onChange).toHaveBeenLastCalledWith([]);
  expect(headers()).toEqual(['Name', 'Color', 'Price']);
});

test('<TableColumnMenu /> keeps ids it does not know', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Fruits initial={['old', 'price']} onChange={onChange} />);

  await user.click(screen.getByRole('button', { name: 'Columns' }));
  await user.click(
    await screen.findByRole('menuitemcheckbox', { name: 'Price' }),
  );

  expect(onChange).toHaveBeenLastCalledWith(['old']);

  await user.click(screen.getByRole('menuitemcheckbox', { name: 'Color' }));

  expect(onChange).toHaveBeenLastCalledWith(['old', 'color']);
});

test('<TableColumnMenu /> does not hide the last column on screen', async () => {
  // A disabled item has `pointer-events: none`, so the click goes through.
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  const onChange = vi.fn();
  const twoColumns = columns.slice(1);
  render(
    <TableColumnMenu
      columns={twoColumns}
      hiddenColumns={['color']}
      onHiddenColumnsChange={onChange}
    />,
  );

  await user.click(screen.getByRole('button', { name: 'Columns' }));
  const price = await screen.findByRole('menuitemcheckbox', { name: 'Price' });

  expect(price).toHaveAttribute('aria-disabled', 'true');

  await user.click(price);

  expect(onChange).not.toHaveBeenCalled();
  expect(
    screen.getByRole('menuitemcheckbox', { name: 'Color' }),
  ).not.toHaveAttribute('aria-disabled');
});

test('<TableColumnMenu /> names columns with plain text', async () => {
  const user = userEvent.setup();
  render(
    <TableColumnMenu
      columns={[
        { id: 'name', header: 'Name' },
        { id: 'count', header: 42 },
        { id: 'actions', header: '' },
        { id: 'blank', header: '   ' },
        { id: 'flag', header: null },
        {
          id: 'edit',
          header: <span className="dmk-visually-hidden">Edit</span>,
        },
        {
          id: 'pick',
          header: (
            <button type="button" id="pick-all">
              Pick all
            </button>
          ),
        },
        { id: 'starred', header: <span>★</span>, label: 'Starred' },
        { id: 'empty', header: 'Empty label', label: ' ' },
      ]}
      hiddenColumns={['flag']}
      onHiddenColumnsChange={() => {}}
    />,
  );

  await user.click(screen.getByRole('button', { name: 'Columns' }));
  const items = await screen.findAllByRole('menuitemcheckbox');

  expect(items.map((item) => item.textContent?.trim())).toEqual([
    'Name',
    '42',
    'actions',
    'blank',
    'flag',
    'edit',
    'pick',
    'Starred',
    'Empty label',
  ]);
  // Every choice has a name, also the hidden one with no check mark.
  expect(
    screen.getByRole('menuitemcheckbox', { name: 'flag' }),
  ).toHaveAttribute('aria-checked', 'false');
  // The control in a header is not copied into the menu.
  expect(screen.queryByRole('button', { name: 'Pick all' })).toBeNull();
});

test('<TableColumnMenu /> shows the column the table shows when all are hidden', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <TableColumnMenu
      columns={columns.slice(1)}
      hiddenColumns={['color', 'price']}
      onHiddenColumnsChange={onChange}
    />,
  );

  await user.click(screen.getByRole('button', { name: 'Columns' }));
  const color = await screen.findByRole('menuitemcheckbox', { name: 'Color' });

  expect(color).toHaveAttribute('aria-checked', 'true');
  expect(color).toHaveAttribute('aria-disabled', 'true');
  expect(
    screen.getByRole('menuitemcheckbox', { name: 'Price' }),
  ).toHaveAttribute('aria-checked', 'false');

  // Showing Price keeps Color, as it was on screen.
  await user.click(screen.getByRole('menuitemcheckbox', { name: 'Price' }));

  expect(onChange).toHaveBeenLastCalledWith([]);
});

test('<TableColumnMenu /> is disabled with no column to hide', () => {
  const props = { hiddenColumns: [], onHiddenColumnsChange: () => {} };
  const { rerender } = render(<TableColumnMenu {...props} columns={[]} />);
  const button = () => screen.getByRole('button', { name: 'Columns' });

  expect(button()).toBeDisabled();

  rerender(<TableColumnMenu {...props} columns={columns.slice(0, 1)} />);

  expect(button()).toBeDisabled();

  rerender(<TableColumnMenu {...props} columns={columns} />);

  expect(button()).toBeEnabled();

  rerender(
    <TableColumnMenu
      {...props}
      columns={columns}
      buttonProps={{ disabled: true }}
    />,
  );

  expect(button()).toBeDisabled();
});

test('<TableColumnMenu /> closes when its choices run out', async () => {
  const user = userEvent.setup();
  const props = { hiddenColumns: [], onHiddenColumnsChange: () => {} };
  const { rerender } = render(<TableColumnMenu {...props} columns={columns} />);
  const button = () => screen.getByRole('button', { name: 'Columns' });

  await user.click(button());
  await screen.findByRole('menu');
  await user.keyboard('{ArrowDown}');

  rerender(<TableColumnMenu {...props} columns={[]} />);

  expect(screen.queryByRole('menu')).toBeNull();
  expect(button()).toBeDisabled();
  expect(button()).not.toHaveAttribute('aria-expanded', 'true');

  // It stays closed when the choices come back, and opens again.
  rerender(<TableColumnMenu {...props} columns={columns} />);

  expect(screen.queryByRole('menu')).toBeNull();

  button().focus();
  await user.keyboard('{Enter}');

  expect(await screen.findByRole('menu')).toBeVisible();
});

test('<TableColumnMenu /> takes a label, button props and the language', () => {
  const { rerender } = render(
    <LocaleProvider locale="nb">
      <TableColumnMenu
        columns={columns}
        hiddenColumns={[]}
        onHiddenColumnsChange={() => {}}
      />
    </LocaleProvider>,
  );

  expect(screen.getByRole('button', { name: 'Kolonner' })).toBeInTheDocument();

  rerender(
    <TableColumnMenu
      columns={columns}
      hiddenColumns={[]}
      onHiddenColumnsChange={() => {}}
      label="Fields"
      buttonProps={{ variant: 'text', className: 'tools' }}
    />,
  );

  expect(screen.getByRole('button', { name: 'Fields' })).toHaveClass('tools');
});
