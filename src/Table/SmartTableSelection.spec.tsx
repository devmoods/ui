import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ComponentProps, useState } from 'react';

import {
  SmartTable,
  type SmartTableDefinition,
  type SmartTableProps,
} from './Table';

import { Checkbox } from '../Checkbox';
import { CheckboxGroup } from '../CheckboxGroup';
import { LocaleProvider } from '../LocaleProvider';

interface Fruit {
  id: number;
  name: string;
  price: number;
}

const fruits: Fruit[] = [
  { id: 1, name: 'Banana', price: 3 },
  { id: 2, name: 'Apple', price: 5 },
  { id: 3, name: 'Cherry', price: 1 },
  { id: 4, name: 'Date', price: 4 },
  { id: 5, name: 'Elderberry', price: 2 },
];

const columns: SmartTableDefinition<Fruit>[] = [
  { id: 'name', header: 'Name', renderCell: (fruit) => fruit.name },
  { id: 'price', header: 'Price', renderCell: (fruit) => fruit.price },
];

// Holds the selected ids, like an app, and reports every change.
function Selectable({
  initial = [],
  onChange,
  ...props
}: Partial<ComponentProps<typeof SmartTable<Fruit, number>>> & {
  initial?: number[];
  onChange?: (ids: number[]) => void;
}) {
  const [selected, setSelected] = useState<number[]>(initial);
  return (
    <SmartTable
      items={fruits}
      columns={columns}
      selectedIds={selected}
      onSelectionChange={(ids) => {
        onChange?.(ids);
        setSelected(ids);
      }}
      {...props}
    />
  );
}

const row = (name: string) =>
  screen.getByRole('checkbox', { name: `Select ${name}` });

const pageBox = () =>
  screen.getByRole('checkbox', { name: 'Select all rows on this page' });

test('a canceled header click leaves the sort order alone', async () => {
  const user = userEvent.setup();
  const onSortChange = vi.fn();
  render(
    <Selectable
      onClickCapture={(e) => e.preventDefault()}
      onSortChange={onSortChange}
    />,
  );

  await user.click(screen.getByRole('button', { name: 'Name' }));

  expect(onSortChange).not.toHaveBeenCalled();
});

test('a canceled Shift click on a label leaves row selection alone', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <Selectable
      onClickCapture={(e) => e.preventDefault()}
      onChange={onChange}
    />,
  );

  await user.keyboard('{Shift>}');
  await user.click(row('Banana').closest('label')!);
  await user.keyboard('{/Shift}');

  expect(onChange).not.toHaveBeenCalled();
  expect(row('Banana')).not.toBeChecked();
});

test('<SmartTable /> has no checkboxes without selectedIds', () => {
  render(<SmartTable items={fruits} columns={columns} />);

  expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  expect(screen.getAllByRole('columnheader')).toHaveLength(2);
});

test('<SmartTable selectedIds /> names each checkbox by the first column', () => {
  render(<Selectable />);

  expect(screen.getAllByRole('columnheader')).toHaveLength(3);
  expect(pageBox()).toBeInTheDocument();
  expect(row('Banana')).not.toBeChecked();
});

test('<SmartTable selectedIds /> gives two tables their own ids', () => {
  render(
    <>
      <Selectable />
      <Selectable />
    </>,
  );

  expect(
    screen.getAllByRole('checkbox', { name: 'Select Banana' }),
  ).toHaveLength(2);

  const ids = Array.from(document.querySelectorAll('[id]'), (el) => el.id);

  expect(new Set(ids).size).toBe(ids.length);
});

test('<SmartTable selectedIds /> selects and unselects a row', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Selectable onChange={onChange} />);

  await user.click(row('Apple'));

  expect(onChange).toHaveBeenLastCalledWith([2]);
  expect(row('Apple')).toBeChecked();
  expect(row('Apple').closest('tr')).toHaveAttribute('data-selected', 'true');
  expect(row('Banana').closest('tr')).not.toHaveAttribute('data-selected');

  await user.click(row('Apple'));

  expect(onChange).toHaveBeenLastCalledWith([]);
  expect(row('Apple')).not.toBeChecked();
});

test('<SmartTable selectedIds /> selects all rows on the page from the header', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Selectable onChange={onChange} limits={[2]} initial={[5]} />);

  // Row 5 is on another page, so the page has none selected.
  expect(pageBox()).not.toBeChecked();
  expect(pageBox()).toHaveAttribute('aria-checked', 'false');

  await user.click(row('Apple'));

  expect(pageBox()).toHaveAttribute('aria-checked', 'mixed');

  // Only the missing one is added, and the order of the others is kept.
  await user.click(pageBox());

  expect(onChange).toHaveBeenLastCalledWith([5, 2, 1]);
  expect(pageBox()).toBeChecked();

  await user.click(pageBox());

  expect(onChange).toHaveBeenLastCalledWith([5]);
});

test('<SmartTable selectedIds /> keeps the selection on other pages', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Selectable onChange={onChange} limits={[2]} />);

  await user.click(row('Banana'));
  await user.click(screen.getByRole('button', { name: 'Increase' }));

  expect(pageBox()).not.toBeChecked();

  await user.click(row('Date'));

  expect(onChange).toHaveBeenLastCalledWith([1, 4]);

  await user.click(screen.getByRole('button', { name: 'Decrease' }));

  expect(row('Banana')).toBeChecked();
  expect(row('Apple')).not.toBeChecked();
});

test('<SmartTable selectedIds /> keeps the selection when sorted', async () => {
  const user = userEvent.setup();
  render(<Selectable limits={[2]} />);

  await user.click(row('Banana'));
  // Sorted by name, Banana is still on page 1, now second.
  await user.click(screen.getByRole('button', { name: 'Name' }));

  expect(row('Banana')).toBeChecked();
  expect(row('Apple')).not.toBeChecked();
});

test('<SmartTable selectedIds /> keeps rows hidden by a search selected', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { rerender } = render(<Selectable onChange={onChange} />);

  await user.click(row('Banana'));
  rerender(<Selectable onChange={onChange} search="err" />);

  expect(screen.queryByRole('checkbox', { name: 'Select Banana' })).toBeNull();

  // The header covers only the rows that are shown.
  await user.click(pageBox());

  expect(onChange).toHaveBeenLastCalledWith([1, 3, 5]);
});

test('<SmartTable selectedIds /> selects a range with Shift and click', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Selectable onChange={onChange} />);

  await user.click(row('Apple'));
  await user.keyboard('{Shift>}');
  await user.click(row('Date'));
  await user.keyboard('{/Shift}');

  expect(onChange).toHaveBeenLastCalledWith([2, 3, 4]);

  // Upwards from the last click, and unselecting, as the clicked row is
  // now unselected.
  await user.keyboard('{Shift>}');
  await user.click(row('Cherry'));
  await user.keyboard('{/Shift}');

  expect(onChange).toHaveBeenLastCalledWith([2]);

  // A plain click after a Shift click selects one row.
  await user.click(row('Elderberry'));

  expect(onChange).toHaveBeenLastCalledWith([2, 5]);
});

test('<SmartTable selectedIds /> selects a range with Shift and a click on the label', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Selectable onChange={onChange} />);
  const label = (name: string) => row(name).closest('label')!;

  await user.click(label('Apple'));

  expect(onChange).toHaveBeenLastCalledWith([2]);

  await user.keyboard('{Shift>}');
  await user.click(label('Date'));
  await user.keyboard('{/Shift}');

  // Once, not again from the click the label sends to the checkbox.
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(onChange).toHaveBeenLastCalledWith([2, 3, 4]);

  await user.keyboard('{Shift>}');
  await user.click(label('Cherry'));
  await user.keyboard('{/Shift}');

  expect(onChange).toHaveBeenLastCalledWith([2]);

  // The cell outside the label, like in a tall row, does nothing, also
  // with Shift.
  await user.click(row('Elderberry').closest('td')!);
  await user.keyboard('{Shift>}');
  await user.click(row('Elderberry').closest('td')!);
  await user.keyboard('{/Shift}');

  expect(onChange).toHaveBeenCalledTimes(3);
});

test('<SmartTable selectedIds /> selects one row with Shift when the last click was on another page', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Selectable onChange={onChange} limits={[2]} />);

  await user.click(row('Banana'));
  await user.click(screen.getByRole('button', { name: 'Increase' }));
  await user.keyboard('{Shift>}');
  await user.click(row('Date'));
  await user.keyboard('{/Shift}');

  expect(onChange).toHaveBeenLastCalledWith([1, 4]);
});

test('<SmartTable selectedIds /> starts no Shift range from the header', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Selectable onChange={onChange} />);

  await user.click(row('Banana'));
  await user.click(pageBox());
  await user.click(pageBox());
  await user.keyboard('{Shift>}');
  await user.click(row('Date'));
  await user.keyboard('{/Shift}');

  expect(onChange).toHaveBeenLastCalledWith([4]);
});

test('<SmartTable selectedIds /> does not select text on Shift and click', () => {
  render(<Selectable />);
  const cell = row('Apple').closest('td')!;
  const shift = new MouseEvent('mousedown', {
    bubbles: true,
    cancelable: true,
    shiftKey: true,
  });
  cell.dispatchEvent(shift);

  expect(shift.defaultPrevented).toBe(true);

  const plain = new MouseEvent('mousedown', {
    bubbles: true,
    cancelable: true,
  });
  cell.dispatchEvent(plain);

  expect(plain.defaultPrevented).toBe(false);
});

test('<SmartTable manual selectedIds /> keeps ids that are not on the page', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <Selectable
      manual
      total={50}
      items={fruits.slice(0, 2)}
      initial={[40, 41]}
      onChange={onChange}
    />,
  );

  await user.click(pageBox());

  expect(onChange).toHaveBeenLastCalledWith([40, 41, 1, 2]);
});

test('<SmartTable selectedIds /> matches ids as text, and uses getRowId', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <SmartTable
      items={fruits}
      columns={columns}
      getRowId={(fruit) => `fruit-${fruit.id}`}
      selectedIds={['fruit-2']}
      onSelectionChange={onChange}
    />,
  );

  expect(row('Apple')).toBeChecked();

  await user.click(row('Banana'));

  expect(onChange).toHaveBeenLastCalledWith(['fruit-2', 'fruit-1']);
});

test('<SmartTable selectedIds /> sees a text id from the URL as the same row as a number', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <SmartTable
      items={fruits}
      columns={columns}
      selectedIds={['2']}
      onSelectionChange={onChange}
    />,
  );

  expect(row('Apple')).toBeChecked();

  await user.click(row('Banana'));

  // The row's own id is a number, so the callback must take both.
  expect(onChange).toHaveBeenLastCalledWith(['2', 1]);

  await user.click(row('Apple'));

  expect(onChange).toHaveBeenLastCalledWith([]);
});

test('<SmartTable selectedIds /> types the ids like getRowId, or else like the id field', () => {
  function Typed() {
    const [numbers, setNumbers] = useState<number[]>([]);
    const [texts, setTexts] = useState<string[]>([]);
    return (
      <>
        <SmartTable
          items={fruits}
          selectedIds={numbers}
          onSelectionChange={setNumbers}
        />
        <SmartTable
          items={fruits}
          getRowId={(fruit) => String(fruit.id)}
          selectedIds={texts}
          onSelectionChange={setTexts}
        />
        <SmartTable
          items={fruits}
          getRowId={(fruit) => fruit.name}
          selectedIds={['Apple']}
          onSelectionChange={(ids) => ids.map((id) => id.trim())}
        />
        <SmartTable
          items={fruits}
          selectedIds={[]}
          onSelectionChange={(ids) => ids.map((id) => id.toFixed())}
        />
        {/* The rows' ids are numbers, so texts need a getRowId. */}
        <SmartTable
          items={fruits}
          selectedIds={texts}
          // @ts-expect-error The table adds numbers.
          onSelectionChange={setTexts}
        />
        <SmartTable
          items={fruits}
          selectedIds={['2']}
          // @ts-expect-error The table adds numbers.
          onSelectionChange={(ids: string[]) => ids.map((id) => id.trim())}
        />
      </>
    );
  }
  render(<Typed />);

  expect(screen.getAllByRole('table')).toHaveLength(6);
});

test('<SmartTable /> takes props typed as SmartTableProps, like in a wrapper', () => {
  function MyTable<T extends object>(props: SmartTableProps<T>) {
    return <SmartTable {...props} />;
  }
  render(<MyTable items={fruits} columns={columns} selectedIds={[1]} />);

  expect(row('Banana')).toBeChecked();
});

test('<SmartTable selectedIds /> gives rows without an id no checkbox', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const items = [
    { id: 1, name: 'Saved' },
    { id: null, name: 'Draft' },
    { name: 'Other draft' },
  ];
  render(
    <SmartTable
      items={items}
      columns={[{ id: 'name', header: 'Name', renderCell: (x) => x.name }]}
      selectedIds={[]}
      onSelectionChange={onChange}
    />,
  );

  expect(screen.getAllByRole('checkbox')).toHaveLength(2);

  await user.click(pageBox());

  expect(onChange).toHaveBeenLastCalledWith([1]);
  expect(pageBox()).not.toBeChecked();
});

test('<SmartTable selectedIds /> works without onSelectionChange', async () => {
  const user = userEvent.setup();
  render(<SmartTable items={fruits} columns={columns} selectedIds={[1]} />);
  await user.click(row('Apple'));
  await user.click(pageBox());

  expect(row('Banana')).toBeChecked();
  expect(row('Apple')).not.toBeChecked();
});

test('<SmartTable selectedIds /> names the checkbox without columns', () => {
  render(<SmartTable items={fruits} columns={[]} selectedIds={[]} />);

  expect(screen.getAllByRole('checkbox', { name: 'Select' })).toHaveLength(5);
});

test('<SmartTable selectedIds /> disables the header checkbox while empty, and counts its column', () => {
  render(
    <SmartTable
      items={[]}
      columns={columns}
      selectedIds={[]}
      renderEmpty={({ numColumns }) => (
        <tr>
          <td colSpan={numColumns}>Nothing</td>
        </tr>
      )}
    />,
  );

  expect(pageBox()).toBeDisabled();
  expect(screen.getByText('Nothing')).toHaveAttribute('colspan', '3');
});

test('<SmartTable selectedIds /> without items yet', () => {
  render(<SmartTable items={null} columns={columns} selectedIds={[1]} />);

  expect(pageBox()).toBeDisabled();
});

test('<SmartTable selectedIds /> names the checkboxes in Norwegian', () => {
  render(
    <LocaleProvider locale="nb">
      <Selectable />
    </LocaleProvider>,
  );

  expect(
    screen.getByRole('checkbox', { name: 'Velg alle rader på denne siden' }),
  ).toBeInTheDocument();

  const table = screen.getByRole('table');

  expect(
    within(table).getByRole('checkbox', { name: 'Velg Banana' }),
  ).toBeInTheDocument();
});

test('<SmartTable /> still takes the props of older versions', () => {
  // Compiles without a cast: getRowId with numbers or texts, and no
  // selection.
  render(
    <>
      <SmartTable items={fruits} getRowId={(fruit) => fruit.id} />
      <SmartTable items={fruits} getRowId={(fruit) => fruit.name} />
    </>,
  );

  expect(screen.getAllByRole('table')).toHaveLength(2);
});

test('<SmartTable selectedIds /> is not part of a CheckboxGroup around it', async () => {
  const user = userEvent.setup();
  const onSelection = vi.fn();
  const onGroup = vi.fn();
  function Grouped() {
    const [organic, setOrganic] = useState<string[]>(['Apple']);
    return (
      <CheckboxGroup
        name="organic"
        value={organic}
        onChange={(values: string[]) => {
          onGroup(values);
          setOrganic(values);
        }}
      >
        <Selectable
          initial={[1]}
          onChange={onSelection}
          columns={[
            ...columns,
            {
              id: 'organic',
              header: 'Organic',
              renderCell: (fruit) => (
                <Checkbox
                  value={fruit.name}
                  aria-label={`Organic ${fruit.name}`}
                />
              ),
            },
          ]}
        />
      </CheckboxGroup>
    );
  }
  render(<Grouped />);

  // The group holds Apple, the table holds Banana.
  expect(row('Banana')).toBeChecked();
  expect(row('Apple')).not.toBeChecked();
  expect(row('Banana')).not.toHaveAttribute('name');

  await user.click(row('Cherry'));
  await user.click(pageBox());

  expect(onSelection).toHaveBeenLastCalledWith([1, 3, 2, 4, 5]);
  expect(onGroup).not.toHaveBeenCalled();

  await user.click(screen.getByRole('checkbox', { name: 'Organic Banana' }));

  expect(onGroup).toHaveBeenLastCalledWith(['Apple', 'Banana']);
  expect(onSelection).toHaveBeenCalledTimes(2);
});
