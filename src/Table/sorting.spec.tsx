import { sortSelf, sorted } from './sorting';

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
