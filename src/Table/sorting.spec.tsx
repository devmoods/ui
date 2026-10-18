import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import {
  createSorter,
  createTableSorting,
  sortSelf,
  sorted,
  useSorting,
} from './sorting';

interface User {
  id: number;
  name: string;
  age: number;
}

const users: User[] = [
  { name: 'A', age: 20, id: 1 },
  { name: 'B', age: 9, id: 2 },
  { name: 'B', age: 20, id: 3 },
];

test('sort objects', () => {
  expect(sorted(users)).toEqual(users);
});

test('sort', () => {
  expect(sorted([1, 3, 2, 4])).toEqual([1, 2, 3, 4]);
});

test('sort asc/desc', () => {
  expect(sorted(users, 'age').map((u) => u.id)).toEqual([2, 1, 3]);
  expect(sorted(users, '-age').map((u) => u.id)).toEqual([1, 3, 2]);
});

test('sort', () => {
  expect(sorted(users, [(u) => u.age < 10]).map((u) => u.id)).toEqual([
    1, 3, 2,
  ]);
  expect(sorted(users, ['-name', (u) => u.age]).map((u) => u.id)).toEqual([
    2, 3, 1,
  ]);

  expect(sorted(['a', 'c', 'b', 'aa'], [(x) => x.length, sortSelf])).toEqual([
    'a',
    'b',
    'c',
    'aa',
  ]);

  expect(sorted([1, null, 3, 4, 5, null])).toEqual([null, null, 1, 3, 4, 5]);
  expect(
    sorted([1, null, 3, 5, 4, null], [(x) => x == null, (x) => x]),
  ).toEqual([1, 3, 4, 5, null, null]);

  expect(sorted([1, 2, 10])).toEqual([1, 2, 10]);
  expect(sorted(['1', '2', '10'])).toEqual(['1', '10', '2']);
  expect(sorted(['a', 'aaa', 'aa'], (x) => x.length)).toEqual([
    'a',
    'aa',
    'aaa',
  ]);
  expect(sorted([1, 5, 2, 3, 4], (x) => x % 2 === 0)).toEqual([1, 5, 3, 2, 4]);
});

test('sort array of tuples', () => {
  const entries = [
    [0, 'a', 2],
    [1, 'b', 1],
  ];

  expect(sorted(entries, [(k) => k[0]])).toEqual([entries[0], entries[1]]);
  expect(sorted(entries, [(k) => k[2]])).toEqual([entries[1], entries[0]]);
});

test('sort with nulls', () => {
  const names = ['a', 'b', 'c', 'D', null, undefined].map((name) => ({ name }));
  expect(sorted(names, 'name').map((x) => x.name)).toEqual([
    'a',
    'b',
    'c',
    'D',
    null,
    undefined,
  ]);

  expect(sorted(names, '-name').map((x) => x.name)).toEqual([
    'D',
    'c',
    'b',
    'a',
    null,
    undefined,
  ]);
});

test('sort multi', () => {
  expect(
    sorted([
      [1, 2, 1],
      [1, 1, 1],
    ]),
  ).toEqual([
    [1, 1, 1],
    [1, 2, 1],
  ]);
});

test('sort fn tuple', () => {
  const values = [
    { name: 'a', n: 2, m: 1 },
    { name: 'a', n: 1, m: 1 },
    { name: 'b', n: 1, m: 1 },
  ];

  expect(sorted(values, ['name', '-n'])).toEqual(
    sorted(values, (x) => [x.name, -x.n]),
  );
});

test('sort puts NaN and invalid dates last, like null', () => {
  const rows = [10, NaN, 2, null, 1].map((value) => ({ value }));
  expect(sorted(rows, 'value').map((x) => x.value)).toEqual([
    1,
    2,
    10,
    NaN,
    null,
  ]);
  expect(sorted(rows, '-value').map((x) => x.value)).toEqual([
    10,
    2,
    1,
    NaN,
    null,
  ]);

  const invalid = new Date('nope');
  const dates = [new Date(2024, 1, 1), invalid, new Date(2023, 1, 1)];
  expect(
    sorted(
      dates.map((date) => ({ date })),
      'date',
    ).map((x) => x.date),
  ).toEqual([dates[2], dates[0], invalid]);
});

test('sort mixed types in the same order, whatever the input order', () => {
  const values = ['b', 10, 'a', 9, true];
  const expected = [true, 9, 10, 'a', 'b'];

  expect(sorted(values)).toEqual(expected);
  expect(sorted(values.slice().reverse())).toEqual(expected);
});

test('sort keeps missing values first without keys', () => {
  expect(sorted([null, 2, NaN, 1])).toEqual([null, NaN, 1, 2]);
  expect(sorted([2, null])).toEqual([null, 2]);
});

test('sort dates, booleans and other values', () => {
  const a = new Date(2020, 0, 1);
  const b = new Date(2021, 0, 1);
  expect(sorted([b, a])).toEqual([a, b]);
  expect(sorted(['x', b, 1])).toEqual([1, b, 'x']);
  expect(sorted([true, false, true])).toEqual([false, true, true]);
  expect(sorted([{ a: 1 }, 'b'])).toEqual(['b', { a: 1 }]);
});

test('sort with a string key on values that are not objects', () => {
  expect(sorted([2, 1], 'x' as never)).toEqual([1, 2]);
  expect(sorted([null, { x: 1 }], 'x' as never)).toEqual([{ x: 1 }, null]);
});

test('sort puts a shorter key after a longer one', () => {
  expect(sorted([[1], [1, 2]], (x) => x)).toEqual([[1, 2], [1]]);
});

test('sort reads the value of each item only once', () => {
  const items = Array.from({ length: 100 }, (_, i) => ({ n: (i * 37) % 100 }));
  const getValue = vi.fn((item: { n: number }) => item.n);

  const result = sorted(items, getValue);

  expect(result.map((item) => item.n)).toEqual(
    Array.from({ length: 100 }, (_, i) => i),
  );
  expect(getValue).toHaveBeenCalledTimes(100);
});

test('createSorter uses getters with a context', () => {
  const sort = createSorter<{ name: string }>(
    ['-name'],
    { name: (row, context) => context[row.name] },
    { a: 2, b: 1, c: 3 },
  );
  expect(sort([{ name: 'a' }, { name: 'b' }, { name: 'c' }])).toEqual([
    { name: 'c' },
    { name: 'a' },
    { name: 'b' },
  ]);

  const empty = createSorter<{ name: string }>(['name'], { name: undefined });
  expect(empty([{ name: 'b' }, { name: 'a' }])).toEqual([
    { name: 'b' },
    { name: 'a' },
  ]);
});

test('createTableSorting cycles a column from asc to desc to off', () => {
  const { sortReducer, multi } = createTableSorting<{ a: 1; b: 2 }>();
  expect(multi).toBe(true);

  let state = sortReducer([], { column: 'a', shiftKey: false });
  expect(state).toEqual(['a']);
  state = sortReducer(state, { column: 'b', shiftKey: true });
  expect(state).toEqual(['a', 'b']);
  state = sortReducer(state, { column: 'a', shiftKey: false });
  expect(state).toEqual(['-a', 'b']);
  state = sortReducer(state, { column: 'a', shiftKey: false });
  expect(state).toEqual(['b']);
  expect(sortReducer(['a', 'b'], { column: null, shiftKey: false })).toEqual(
    [],
  );
});

test('createTableSorting without multi sorts one column at a time', () => {
  const { sortReducer } = createTableSorting<{ a: 1; b: 2 }>({
    multi: false,
  });
  expect(sortReducer(['a'], { column: 'b', shiftKey: true })).toEqual(['b']);
});

interface Row {
  name: string;
  age: number;
}

const rows: Row[] = [
  { name: 'Bob', age: 30 },
  { name: 'Ann', age: 40 },
  { name: 'Cid', age: 30 },
];

const tableSorting = createTableSorting<Row>();

function SortableTable({ initial }: { initial?: ('name' | 'age')[] }) {
  const {
    getThProps,
    sorted: sortRows,
    toggleSortColumn,
  } = useSorting(tableSorting, {
    initialSortingColumns: initial,
  });
  return (
    <table>
      <thead>
        <tr>
          <th {...getThProps('name', 'Name')} />
          <th {...getThProps('age')} />
        </tr>
      </thead>
      <tbody>
        {sortRows(rows).map((row) => (
          <tr key={row.name}>
            <td>{row.name}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td>
            <button
              onClick={() =>
                toggleSortColumn({ column: null, shiftKey: false })
              }
            >
              Reset
            </button>
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

const names = () =>
  screen
    .getAllByRole('cell')
    .slice(0, 3)
    .map((cell) => cell.textContent);

test('useSorting sorts when a header is clicked', async () => {
  const user = userEvent.setup();
  render(<SortableTable />);
  const name = screen.getByRole('columnheader', { name: /Name/ });

  expect(name).toHaveAttribute('data-sortable', 'true');
  expect(names()).toEqual(['Bob', 'Ann', 'Cid']);

  await user.click(name);
  expect(names()).toEqual(['Ann', 'Bob', 'Cid']);
  expect(name.querySelector('sup')).toBeNull();

  await user.click(name);
  expect(names()).toEqual(['Cid', 'Bob', 'Ann']);

  await user.click(name);
  expect(names()).toEqual(['Bob', 'Ann', 'Cid']);
});

test('useSorting shows the priority when sorting by many columns', async () => {
  const user = userEvent.setup();
  render(<SortableTable initial={['age']} />);
  const name = screen.getByRole('columnheader', { name: /Name/ });
  const age = screen.getByRole('columnheader', { name: /age/ });

  await user.keyboard('{Shift>}');
  await user.click(name);
  await user.keyboard('{/Shift}');
  expect(names()).toEqual(['Bob', 'Cid', 'Ann']);
  expect(age.querySelector('sup')).toHaveTextContent('1');
  expect(name.querySelector('sup')).toHaveTextContent('2');

  await user.click(age);
  expect(names()).toEqual(['Ann', 'Bob', 'Cid']);
  expect(age.querySelector('sup')).toHaveTextContent('1');

  await user.click(screen.getByRole('button', { name: 'Reset' }));
  expect(names()).toEqual(['Bob', 'Ann', 'Cid']);
  expect(age.querySelector('sup')).toBeNull();
});
