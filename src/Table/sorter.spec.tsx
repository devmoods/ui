import { createSorter, sortSelf, sorted } from './Table';

interface User {
  id: number;
  name: string;
  age: number;
}

test('sort', () => {
  const sorter = createSorter<User>([u => u.age < 10, 'name']);

  const users: User[] = [
    { name: 'A', age: 20, id: 1 },
    { name: 'B', age: 9, id: 2 },
    { name: 'B', age: 20, id: 3 }
  ];

  expect(sorter(users).map(u => u.id)).toEqual([3, 1, 2]);

  expect(sorted(users, [u => u.age < 10]).map(u => u.id)).toEqual([1, 3, 2]);
  expect(sorted(users, ['name', u => u.age]).map(u => u.id)).toEqual([2, 3, 1]);

  expect(sorted(['a', 'c', 'b', 'aa'], [x => x.length, sortSelf])).toEqual([
    'a',
    'b',
    'c',
    'aa'
  ]);

  expect(
    sorted(
      [
        [0, 'a'],
        [1, 'b']
      ],
      [k => k[0]]
    )
  ).toEqual([
    [0, 'a'],
    [1, 'b']
  ]);

  expect(sorted([1, null, 3, 4, 5, null])).toEqual([null, null, 1, 3, 4, 5]);
  expect(sorted([1, null, 3, 4, 5, null], [x => x == null, sortSelf])).toEqual([
    1,
    3,
    4,
    5,
    null,
    null
  ]);

  expect(sorted([1, 2, 10])).toEqual([1, 2, 10]);
  expect(sorted(['1', '2', '10'])).toEqual(['1', '10', '2']);
  expect(sorted(['a', 'aaa', 'aa'], [x => x.length])).toEqual([
    'a',
    'aa',
    'aaa'
  ]);

  expect(sorted([1, 2, 3, 4], [x => x % 2 === 0])).toEqual([1, 3, 2, 4]);
});
