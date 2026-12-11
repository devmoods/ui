import { isPromiseLike } from './isPromiseLike';

test('is true for a promise and anything with a then function', () => {
  expect(isPromiseLike(Promise.resolve())).toBe(true);
  expect(isPromiseLike({ then: () => {} })).toBe(true);
  expect(isPromiseLike(Object.assign(() => {}, { then: () => {} }))).toBe(true);
});

test('is false for other values', () => {
  for (const value of [undefined, null, 0, 'then', {}, { then: 1 }, () => {}]) {
    expect(isPromiseLike(value)).toBe(false);
  }
});
