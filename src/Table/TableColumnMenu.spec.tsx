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
  const { rerender } = render(
    <SmartTable
      items={fruits}
      columns={columns}
      defaultSortColumns={['price']}
    />,
  );
  expect(names()).toEqual(['Cherry', 'Banana', 'Apple']);

  rerender(
    <SmartTable
      items={fruits}
      columns={columns}
      defaultSortColumns={['price']}
      hiddenColumns={['price']}
    />,
  );
  expect(headers()).toEqual(['Name', 'Color']);
  expect(names()).toEqual(['Cherry', 'Banana', 'Apple']);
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

test('<TableColumnMenu /> names a column without a header by its id', async () => {
  const user = userEvent.setup();
  render(
    <TableColumnMenu
      columns={[
        { id: 'name', header: 'Name' },
        { id: 'actions', header: '' },
        { id: 'flag', header: null },
      ]}
      hiddenColumns={[]}
      onHiddenColumnsChange={() => {}}
    />,
  );

  await user.click(screen.getByRole('button', { name: 'Columns' }));
  expect(
    await screen.findByRole('menuitemcheckbox', { name: 'actions' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('menuitemcheckbox', { name: 'flag' }),
  ).toBeInTheDocument();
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
