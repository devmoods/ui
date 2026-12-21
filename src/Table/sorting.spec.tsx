import { act, render, renderHook, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ReactNode } from 'react';

import {
  createCompare,
  createSorter,
  createTableSorting,
  sortSelf,
  sorted,
  useSorting,
} from './sorting';

import { LocaleProvider } from '../LocaleProvider';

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

test('sort by functions and keys', () => {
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

test('sort by a number, then by text', () => {
  const rows = [
    { n: 1, name: 'b' },
    { n: 1, name: 'a' },
    { n: 1, name: 'a' },
    { n: 0, name: 'c' },
  ];

  expect(sorted(rows, ['n', 'name'])).toEqual([
    rows[3],
    rows[1],
    rows[2],
    rows[0],
  ]);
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

test('sort by a key with values of different types', () => {
  const other = { x: 1 };
  const list = ['c'];
  const rows = ['b', list, other, 1, true, 'a'].map((value) => ({ value }));

  // Other values are compared as text: '[object Object]', then 'c'.
  expect(sorted(rows, 'value').map((x) => x.value)).toEqual([
    true,
    1,
    'a',
    'b',
    other,
    list,
  ]);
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

test('createSorter sorts text as English, not in the language of the machine', async () => {
  // The tests can not change the machine, so this acts like a machine set
  // to Norwegian, where å comes after z. The default compare is made when
  // the module loads, so it is loaded again with the fake.
  const RealCollator = Intl.Collator;
  class NorwegianMachineCollator extends RealCollator {
    constructor(locales?: string | string[], options?: Intl.CollatorOptions) {
      const list = locales == null ? [] : [locales].flat();
      super(
        RealCollator.supportedLocalesOf(list).length ? list : 'nb',
        options,
      );
    }
  }
  Intl.Collator = NorwegianMachineCollator as typeof Intl.Collator;
  try {
    vi.resetModules();
    const fresh = await import('./sorting');
    const sort = fresh.createSorter<{ name: string }>(['name']);

    expect(sort([{ name: 'zebra' }, { name: 'ålesund' }])).toEqual([
      { name: 'ålesund' },
      { name: 'zebra' },
    ]);
  } finally {
    Intl.Collator = RealCollator;
  }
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

function SortableTable({
  initial,
  sortColumns,
  onSortChange,
}: {
  initial?: ('name' | 'age')[];
  sortColumns?: ('name' | '-name' | 'age' | '-age')[];
  onSortChange?: (sortColumns: string[]) => void;
}) {
  const {
    getThProps,
    sorted: sortRows,
    toggleSortColumn,
  } = useSorting(tableSorting, {
    initialSortingColumns: initial,
    sortColumns,
    onSortChange,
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

const header = (name: RegExp) => screen.getByRole('columnheader', { name });
const sortButton = (name: RegExp) => screen.getByRole('button', { name });

test('useSorting sorts when a header is clicked', async () => {
  const user = userEvent.setup();
  render(<SortableTable />);
  const name = header(/Name/);

  expect(name).toHaveAttribute('data-sortable', 'true');
  expect(name).not.toHaveAttribute('aria-sort');
  expect(names()).toEqual(['Bob', 'Ann', 'Cid']);

  await user.click(sortButton(/Name/));

  expect(names()).toEqual(['Ann', 'Bob', 'Cid']);
  expect(name).toHaveAttribute('aria-sort', 'ascending');
  expect(name.querySelector('sup')).toBeNull();

  await user.click(sortButton(/Name/));

  expect(names()).toEqual(['Cid', 'Bob', 'Ann']);
  expect(name).toHaveAttribute('aria-sort', 'descending');

  await user.click(sortButton(/Name/));

  expect(names()).toEqual(['Bob', 'Ann', 'Cid']);
  expect(name).not.toHaveAttribute('aria-sort');
});

test('useSorting sorts with the keyboard', async () => {
  const user = userEvent.setup();
  render(<SortableTable />);

  await user.tab();

  expect(sortButton(/Name/)).toHaveFocus();
  expect(sortButton(/Name/)).toHaveAttribute('type', 'button');

  await user.keyboard('{Enter}');

  expect(names()).toEqual(['Ann', 'Bob', 'Cid']);

  await user.keyboard(' ');

  expect(names()).toEqual(['Cid', 'Bob', 'Ann']);
});

test('useSorting shows the priority when sorting by many columns', async () => {
  const user = userEvent.setup();
  render(<SortableTable initial={['age']} />);
  const name = header(/Name/);
  const age = header(/age/);

  await user.keyboard('{Shift>}');
  await user.click(sortButton(/Name/));
  await user.keyboard('{/Shift}');

  expect(names()).toEqual(['Bob', 'Cid', 'Ann']);
  expect(age.querySelector('sup')).toHaveTextContent('1');
  expect(name.querySelector('sup')).toHaveTextContent('2');
  // Only the first sort column has aria-sort.
  expect(age).toHaveAttribute('aria-sort', 'ascending');
  expect(name).not.toHaveAttribute('aria-sort');

  await user.click(sortButton(/age/));

  expect(names()).toEqual(['Ann', 'Bob', 'Cid']);
  expect(age.querySelector('sup')).toHaveTextContent('1');
  expect(age).toHaveAttribute('aria-sort', 'descending');

  await user.click(screen.getByRole('button', { name: 'Reset' }));

  expect(names()).toEqual(['Bob', 'Ann', 'Cid']);
  expect(age.querySelector('sup')).toBeNull();
});

test('useSorting reports changes and keeps its own state', async () => {
  const user = userEvent.setup();
  const onSortChange = vi.fn();
  render(<SortableTable onSortChange={onSortChange} />);

  await user.click(sortButton(/Name/));

  expect(onSortChange).toHaveBeenLastCalledWith(['name']);
  expect(names()).toEqual(['Ann', 'Bob', 'Cid']);
});

test('useSorting follows controlled sort columns', async () => {
  const user = userEvent.setup();
  const onSortChange = vi.fn();
  const { rerender } = render(
    <SortableTable sortColumns={['-name']} onSortChange={onSortChange} />,
  );

  expect(names()).toEqual(['Cid', 'Bob', 'Ann']);

  // The parent decides, so a click alone does not change the order.
  await user.click(sortButton(/Name/));

  expect(onSortChange).toHaveBeenLastCalledWith([]);
  expect(names()).toEqual(['Cid', 'Bob', 'Ann']);

  await user.click(sortButton(/age/));

  expect(onSortChange).toHaveBeenLastCalledWith(['age']);

  rerender(<SortableTable sortColumns={['age']} onSortChange={onSortChange} />);

  expect(names()).toEqual(['Bob', 'Cid', 'Ann']);
  expect(header(/age/)).toHaveAttribute('aria-sort', 'ascending');
});

test('useSorting keeps a change the parent did not take', async () => {
  const user = userEvent.setup();
  const onSortChange = vi.fn();
  render(<SortableTable sortColumns={['-name']} onSortChange={onSortChange} />);

  await user.click(sortButton(/Name/));

  expect(onSortChange).toHaveBeenLastCalledWith([]);

  // The parent kept ['-name'], so the next click starts from that.
  await user.click(sortButton(/Name/));

  expect(onSortChange).toHaveBeenLastCalledWith([]);
});

test('useSorting applies two toggles in one event in order', () => {
  const sorting = createTableSorting<{ name: string; amount: number }>();
  const onSortChange = vi.fn();
  const { result } = renderHook(() => useSorting(sorting, { onSortChange }));

  act(() => {
    result.current.toggleSortColumn({ column: 'name', shiftKey: false });
    result.current.toggleSortColumn({ column: 'amount', shiftKey: true });
  });

  expect(result.current.sortColumns).toEqual(['name', 'amount']);
  expect(onSortChange).toHaveBeenLastCalledWith(['name', 'amount']);

  // Later events start from the new state.
  act(() => {
    result.current.toggleSortColumn({ column: 'name', shiftKey: false });
  });

  expect(result.current.sortColumns).toEqual(['-name', 'amount']);
});

test('useSorting applies two toggles in one event when controlled', () => {
  const sorting = createTableSorting<{ name: string; amount: number }>();
  const onSortChange = vi.fn();
  const { result } = renderHook(() =>
    useSorting(sorting, { sortColumns: [], onSortChange }),
  );

  act(() => {
    result.current.toggleSortColumn({ column: 'name', shiftKey: false });
    result.current.toggleSortColumn({ column: 'amount', shiftKey: true });
  });

  expect(onSortChange).toHaveBeenLastCalledWith(['name', 'amount']);
  // The parent kept [], so it stays.
  expect(result.current.sortColumns).toEqual([]);
});

test('useSorting applies toggles in order across awaits in one batch', async () => {
  const sorting = createTableSorting<{ name: string; amount: number }>();
  const onSortChange = vi.fn();
  const { result } = renderHook(() => useSorting(sorting, { onSortChange }));

  // React renders when act ends, after the await.
  await act(async () => {
    const { toggleSortColumn } = result.current;
    toggleSortColumn({ column: 'name', shiftKey: false });
    await Promise.resolve();
    toggleSortColumn({ column: 'amount', shiftKey: true });
  });

  expect(result.current.sortColumns).toEqual(['name', 'amount']);
  expect(onSortChange).toHaveBeenLastCalledWith(['name', 'amount']);
});

test('useSorting tells screen readers the direction of later sort columns', async () => {
  const user = userEvent.setup();
  render(<SortableTable initial={['age']} />);

  await user.keyboard('{Shift>}');
  await user.click(sortButton(/Name/));
  await user.keyboard('{/Shift}');

  expect(sortButton(/Name/)).toHaveAccessibleName(
    'Name sorted ascending, priority 2',
  );
  // A button may only hold inline content.
  expect(sortButton(/Name/).querySelector('div')).toBeNull();
  expect(sortButton(/age/)).toHaveAccessibleName('age');

  await user.click(sortButton(/Name/));

  expect(sortButton(/Name/)).toHaveAccessibleName(
    'Name sorted descending, priority 2',
  );
  expect(document.querySelectorAll('[aria-sort]')).toHaveLength(1);
});

const people = [{ name: 'Zoe' }, { name: 'Åse' }];

function namesIn(locale?: string) {
  const sorting = createTableSorting<{ name: string }>();
  const wrapper = ({ children }: { children: ReactNode }) =>
    locale ? (
      <LocaleProvider locale={locale}>{children}</LocaleProvider>
    ) : (
      children
    );
  const { result } = renderHook(
    () => useSorting(sorting, { initialSortingColumns: ['name'] }),
    { wrapper },
  );
  return result.current.sorted(people).map((person) => person.name);
}

test('useSorting sorts text in the language of the LocaleProvider', () => {
  expect(namesIn('nb-NO')).toEqual(['Zoe', 'Åse']);
  expect(namesIn('en')).toEqual(['Åse', 'Zoe']);
});

test('useSorting sorts as English without a LocaleProvider', () => {
  // Not the runtime's language, which can differ on the server and in the
  // browser.
  const Collator = vi.spyOn(Intl, 'Collator');

  expect(namesIn()).toEqual(['Åse', 'Zoe']);
  expect(Collator).toHaveBeenCalledWith(['en']);

  Collator.mockRestore();
});

test('createCompare orders text with the given collator', () => {
  const compare = createCompare(new Intl.Collator('nb'));

  expect(['Åse', 'Zoe'].sort(compare)).toEqual(['Zoe', 'Åse']);
  expect(compare(true, true)).toBe(0);
  expect(compare(false, true)).toBeLessThan(0);
  expect(compare(true, false)).toBeGreaterThan(0);
});

test('createCompare sees equal infinite numbers as equal', () => {
  const compare = createCompare(new Intl.Collator('en'));

  expect(compare(Infinity, Infinity)).toBe(0);
  expect(compare(-Infinity, -Infinity)).toBe(0);
  expect(compare(-Infinity, Infinity)).toBeLessThan(0);
  expect(compare(Infinity, 1)).toBeGreaterThan(0);
  expect(compare(1, 2)).toBeLessThan(0);
});

test('sort uses the next value of a list when infinite numbers are equal', () => {
  const items = [
    { score: Infinity, name: 'b' },
    { score: -Infinity, name: 'd' },
    { score: Infinity, name: 'a' },
    { score: -Infinity, name: 'c' },
  ];

  expect(sorted(items, (x) => [x.score, x.name]).map((x) => x.name)).toEqual([
    'c',
    'd',
    'a',
    'b',
  ]);
  expect(sorted([Infinity, 1, -Infinity, Infinity, -Infinity])).toEqual([
    -Infinity,
    -Infinity,
    1,
    Infinity,
    Infinity,
  ]);
});

test('sort puts null from a sort function last', () => {
  const items = [2, null, 1, null, 3].map((value) => ({ value }));

  expect(sorted(items, (row) => row.value).map((x) => x.value)).toEqual([
    1,
    2,
    3,
    null,
    null,
  ]);

  const sort = createSorter<{ value: number | null }>(['-value'], {
    value: (row) => row.value,
  });

  expect(sort(items).map((x) => x.value)).toEqual([3, 2, 1, null, null]);
});

test('sort puts a value after a list that starts with it', () => {
  expect(sorted([1, [1, 2]] as never[], (x) => x)).toEqual([[1, 2], 1]);
  expect(sorted([[1, 2], 1] as never[], (x) => x)).toEqual([[1, 2], 1]);
});

test('sort keeps texts the collator sees as equal in their order', () => {
  // The same letter, written in two ways.
  const items = ['é', 'b', 'e\u0301', 'a'].map((name, id) => ({ id, name }));

  expect(sorted(items, 'name').map((x) => x.id)).toEqual([3, 1, 0, 2]);
  expect(sorted(items, '-name').map((x) => x.id)).toEqual([0, 2, 1, 3]);
});

test('createSorter uses its own compare function', () => {
  const reverse = (a: unknown, b: unknown) =>
    String(b).localeCompare(String(a));
  const items = ['a', null, 'c', 'b', NaN].map((name) => ({ name }));
  const sortBy = (key: 'name' | '-name') =>
    createSorter<{ name: unknown }>(
      [key],
      {},
      undefined,
      reverse,
    )(items).map((x) => x.name);

  expect(sortBy('name')).toEqual(['c', 'b', 'a', null, NaN]);
  expect(sortBy('-name')).toEqual(['a', 'b', 'c', null, NaN]);
});

// Counts the calls to `compare` of every collator.
function countCollatorCalls() {
  const getCompare = Object.getOwnPropertyDescriptor(
    Intl.Collator.prototype,
    'compare',
  )!.get!;
  const counter = { calls: 0 };
  const spy = vi.spyOn(Intl.Collator.prototype, 'compare', 'get');
  onTestFinished(() => spy.mockRestore());
  spy.mockImplementation(function (this: Intl.Collator) {
    const compare = getCompare.call(this) as Intl.Collator['compare'];
    return (a: string, b: string) => {
      counter.calls++;
      return compare(a, b);
    };
  });
  return counter;
}

interface Person {
  name: string | null;
  age: number;
}

// Like a SmartTable with columns written inline: new keys on each render.
function renderSorting(initialItems: Person[], initial: string[]) {
  return renderHook(
    ({ items }: { items: Person[] }) => {
      const sorting = createTableSorting<Person>({
        keys: { name: (person) => person.name },
      });
      const result = useSorting(sorting, {
        initialSortingColumns: initial as never,
      });
      return { ...result, rows: result.sorted(items) };
    },
    { initialProps: { items: initialItems } },
  );
}

const namesOf = (list: Person[]) => list.map((person) => person.name);

test('useSorting does not sort again when only the keys are new', () => {
  const counter = countCollatorCalls();
  const group: Person[] = [
    { name: 'Cid', age: 1 },
    { name: 'Ann', age: 2 },
    { name: 'Bob', age: 3 },
  ];
  const { result, rerender } = renderSorting(group, ['name']);

  expect(namesOf(result.current.rows)).toEqual(['Ann', 'Bob', 'Cid']);
  expect(counter.calls).toBeGreaterThan(0);

  counter.calls = 0;
  // A caller that changes the list does not change the next one.
  result.current.rows.reverse();
  rerender({ items: group.slice() });

  expect(namesOf(result.current.rows)).toEqual(['Ann', 'Bob', 'Cid']);
  expect(counter.calls).toBe(0);
});

test('useSorting sorts again when the values change', () => {
  const group: Person[] = [
    { name: 'Cid', age: 1 },
    { name: 'Ann', age: 2 },
    { name: 'Bob', age: 3 },
  ];
  const { result, rerender } = renderSorting(group, ['name']);

  // Changed in place: the same items with new values.
  group[0].name = 'Abe';
  rerender({ items: group });

  expect(namesOf(result.current.rows)).toEqual(['Abe', 'Ann', 'Bob']);

  group[0].name = null;
  rerender({ items: group });

  expect(namesOf(result.current.rows)).toEqual(['Ann', 'Bob', null]);

  rerender({ items: group.slice() });

  expect(namesOf(result.current.rows)).toEqual(['Ann', 'Bob', null]);

  // Other items, as many as before.
  const others = [{ name: 'Dan', age: 4 }, group[1], group[2]];
  rerender({ items: others });

  expect(namesOf(result.current.rows)).toEqual(['Ann', 'Bob', 'Dan']);
});

test('useSorting sorts again when the numbers or the direction change', () => {
  const group: Person[] = [
    { name: 'Cid', age: 3 },
    { name: 'Ann', age: 1 },
    { name: 'Bob', age: 2 },
  ];
  const { result, rerender } = renderSorting(group, ['age']);

  expect(namesOf(result.current.rows)).toEqual(['Ann', 'Bob', 'Cid']);

  group[0].age = 0;
  rerender({ items: group });

  expect(namesOf(result.current.rows)).toEqual(['Cid', 'Ann', 'Bob']);

  act(() =>
    result.current.toggleSortColumn({ column: 'age', shiftKey: false }),
  );

  expect(namesOf(result.current.rows)).toEqual(['Bob', 'Ann', 'Cid']);

  // One more sort column: more values for each item.
  act(() =>
    result.current.toggleSortColumn({ column: 'name', shiftKey: true }),
  );

  expect(result.current.sortColumns).toEqual(['-age', 'name']);
  expect(namesOf(result.current.rows)).toEqual(['Bob', 'Ann', 'Cid']);
});

test('useSorting uses the order of the texts again', () => {
  const group: Person[] = ['Cid', 'Ann', 'Bob', 'Ann'].map((name, age) => ({
    name,
    age,
  }));
  const counter = countCollatorCalls();
  const { result, rerender } = renderSorting(group, ['name']);

  expect(namesOf(result.current.rows)).toEqual(['Ann', 'Ann', 'Bob', 'Cid']);

  // The other direction needs no new text comparisons.
  counter.calls = 0;
  act(() =>
    result.current.toggleSortColumn({ column: 'name', shiftKey: false }),
  );

  expect(result.current.rows.map((p) => p.age)).toEqual([0, 2, 1, 3]);
  expect(counter.calls).toBe(0);

  // Neither do fewer rows, like after a filter.
  rerender({ items: group.slice(1) });

  expect(namesOf(result.current.rows)).toEqual(['Bob', 'Ann', 'Ann']);
  expect(counter.calls).toBe(0);

  // A new text is put in its place.
  rerender({ items: [...group, { name: 'Bea', age: 4 }] });

  expect(namesOf(result.current.rows)).toEqual([
    'Cid',
    'Bob',
    'Bea',
    'Ann',
    'Ann',
  ]);
  expect(counter.calls).toBeGreaterThan(0);
});

test('useSorting sorts again when the language changes', () => {
  const sorting = createTableSorting<{ name: string }>();
  function Names() {
    const { sorted: sortPeople } = useSorting(sorting, {
      initialSortingColumns: ['name'],
    });
    return (
      <p>
        {sortPeople(people)
          .map((person) => person.name)
          .join()}
      </p>
    );
  }
  const { rerender } = render(
    <LocaleProvider locale="nb-NO">
      <Names />
    </LocaleProvider>,
  );

  expect(screen.getByText(/Zoe/)).toHaveTextContent('Zoe,Åse');

  rerender(
    <LocaleProvider locale="en">
      <Names />
    </LocaleProvider>,
  );

  expect(screen.getByText(/Zoe/)).toHaveTextContent('Åse,Zoe');
});

test('sort gives a sort function only the item', () => {
  // `parseInt` would take the index as the radix.
  expect(sorted(['10', '2', '1'], parseInt)).toEqual(['1', '2', '10']);
});

test('sort with one long list among single values', () => {
  const long = Array.from({ length: 1000 }, (_, i) => i);
  const items: (number | number[])[] = Array.from(
    { length: 10_000 },
    (_, i) => (i * 7) % 10_000,
  );
  items[5000] = long;
  const result = sorted(items, (x) => x);

  // The list starts with 0, like the value 0, but has more values after it.
  expect(result.slice(0, 3)).toEqual([long, 0, 1]);
  expect(result.at(-1)).toBe(9999);
});

test('sort keeps the holes of a sparse list at the end', () => {
  // eslint-disable-next-line no-sparse-arrays
  const items = [{ id: 2 }, , { id: 1 }] as { id: number }[];
  const result = sorted(items, 'id');

  expect(result).toHaveLength(3);
  expect(result.slice(0, 2)).toEqual([{ id: 1 }, { id: 2 }]);
  expect(1 in result).toBe(true);
  expect(2 in result).toBe(false);
});

test('sort turns each value of another type into text once', () => {
  const toString = vi.fn(function (this: { n: number }) {
    return `item ${String(this.n).padStart(3, '0')}`;
  });
  const items = Array.from({ length: 200 }, (_, i) => ({
    value: { n: (i * 37) % 200, toString },
  }));
  const result = sorted(items, 'value');

  expect(result.map((x) => x.value.n)).toEqual(
    Array.from({ length: 200 }, (_, i) => i),
  );
  expect(toString.mock.calls.length).toBeLessThanOrEqual(200);
});

test('sort values that can not be turned into text', () => {
  const dictionary = Object.create(null);
  const items = [{ value: dictionary }, { value: 1 }];

  expect(sorted(items, 'value').map((x) => x.value)).toEqual([1, dictionary]);
});

test('createSorter uses keys added after it was made', () => {
  const keys: ('name' | 'id')[] = ['name'];
  const sort = createSorter<{ name: string; id: number }>(keys);
  const items = [
    { name: 'a', id: 2 },
    { name: 'a', id: 1 },
  ];

  expect(sort(items).map((x) => x.id)).toEqual([2, 1]);

  keys.push('id');

  expect(sort(items).map((x) => x.id)).toEqual([1, 2]);
});

test('createSorter keeps the direction of a compare function that gives Infinity', () => {
  const subtract = (a: unknown, b: unknown) => (a as number) - (b as number);
  const items = [1, Infinity, 2, null].map((value) => ({ value }));
  const sortBy = (key: 'value' | '-value') =>
    createSorter<{ value: number | null }>(
      [key],
      {},
      undefined,
      subtract,
    )(items).map((x) => x.value);

  expect(sortBy('value')).toEqual([1, 2, Infinity, null]);
  expect(sortBy('-value')).toEqual([Infinity, 2, 1, null]);
});

test('useSorting sees rows replaced or added in the same list', () => {
  const list: Person[] = [
    { name: 'Ann', age: 1 },
    { name: 'Bob', age: 2 },
  ];
  const { result, rerender } = renderSorting(list, ['name']);

  expect(result.current.rows).toEqual([list[0], list[1]]);

  // Another row with the same name, in the same list.
  const otherAnn = { name: 'Ann', age: 3 };
  list[0] = otherAnn;
  rerender({ items: list });

  expect(result.current.rows[0]).toBe(otherAnn);

  list.push({ name: 'Abe', age: 4 });
  rerender({ items: list });

  expect(namesOf(result.current.rows)).toEqual(['Abe', 'Ann', 'Bob']);
});

test('useSorting lets the last items go when the sort is turned off', () => {
  const list: Person[] = [
    { name: 'Bob', age: 1 },
    { name: 'Ann', age: 2 },
  ];
  const counter = countCollatorCalls();
  const { result } = renderSorting(list, ['name']);
  act(() => result.current.toggleSortColumn({ column: null, shiftKey: false }));

  // Sorting again starts from nothing: the text order was not kept.
  counter.calls = 0;
  act(() =>
    result.current.toggleSortColumn({ column: 'name', shiftKey: false }),
  );

  expect(namesOf(result.current.rows)).toEqual(['Ann', 'Bob']);
  expect(counter.calls).toBeGreaterThan(0);
});
