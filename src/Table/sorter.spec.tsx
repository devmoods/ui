import { asSorted, createSorter } from './Table';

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
});
