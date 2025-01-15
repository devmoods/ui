import { hashKey } from './useQuery';

test('hashKey', () => {
  expect(hashKey([3, 2, 1])).not.toEqual(hashKey([1, 2, 3]));
  expect(hashKey({ a: 1, b: 2 })).toEqual('{"a":1,"b":2}');
  expect(hashKey({ a: 1, b: 2 })).toEqual(hashKey({ b: 2, a: 1 }));
});
