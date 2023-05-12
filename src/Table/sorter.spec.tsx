import { asSorted, createSorter, sortSelf } from './Table';

interface User {
  id: number;
  name: string;
  age: number;
}

test('sort', () => {
  const sorter = createSorter<User>([u => u.age < 10, '-name']);

  const users: User[] = [
    { name: 'A', age: 20, id: 1 },
    { name: 'B', age: 9, id: 2 },
    { name: 'B', age: 20, id: 3 }
  ];

  expect(sorter(users).map(u => u.id)).toEqual([2, 3, 1]);

  expect(asSorted(users, ['name', u => -u.age]).map(u => u.id)).toEqual([
    1, 2, 3
  ]);

  expect(asSorted(['a', 'c', 'b', 'aa'], [x => x.length, sortSelf])).toEqual([
    'aa',
    'a',
    'b',
    'c'
  ]);

  expect(
    asSorted(
      [
        [0, 'a'],
        [1, 'b']
      ],
      [k => k[0]]
    )
  ).toEqual([
    [1, 'b'],
    [0, 'a']
  ]);
});
