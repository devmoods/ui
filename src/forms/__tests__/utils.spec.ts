import { last, orderProperties, warning } from '../utils';

test('orderProperties(): ', () => {
  expect(orderProperties(['a', 'b', 'c'], ['b', 'a'])).toEqual(['b', 'a', 'c']);
  expect(orderProperties([], ['b', 'a'])).toEqual([]);
  expect(orderProperties(['a', 'b', 'c', 'd'], ['d', 'e', 'f'])).toEqual([
    'd',
    'a',
    'b',
    'c',
  ]);
});

test('last', () => {
  expect(last([])).toEqual(undefined);
  expect(last([1])).toEqual(1);
  expect(last([1, 2, 3])).toEqual(3);
  expect(last([1, 2, 3, null])).toEqual(null);
});

test('warning', () => {
  // eslint-disable-next-line no-console
  console.warn = vi.fn();
  warning(false, 'wowowo');
  warning(true, 'ok');
  // eslint-disable-next-line no-console
  expect(console.warn).toHaveBeenCalledWith('wowowo');
});

// xtest('invariant dev', () => {
//   expect(() => {
//     invariant(false, 'system error');
//   }).toThrow('Invariant failed: system error');

//   expect(() => {
//     invariant(false);
//   }).toThrow('Invariant failed: ');
// });

// xtest('invariant production', () => {
//   process.env.NODE_ENV = 'production';
//   expect(() => {
//     invariant(false, 'system error');
//   }).toThrow('Invariant failed');

//   expect(() => {
//     invariant(false, 'system error');
//   }).not.toThrow('Invariant failed: system error');
// });
