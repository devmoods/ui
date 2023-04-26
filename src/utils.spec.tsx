import { cx, flatten, requiredProp } from './utils';

type Expect<T extends true> = T;

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y
  ? 1
  : 2
  ? true
  : false;

test('cx', () => {
  expect(cx()).toEqual('');
  expect(cx('foo', 'bar', 'baz')).toEqual('foo bar baz');
  expect(cx(['foo', 'bar', 'baz'])).toEqual('foo bar baz');
  expect(cx(false && 'foo', 'bar')).toEqual('bar');
  expect(cx({ foo: true })).toEqual('foo');
  expect(cx({ foo: false })).toEqual('');
});

test('requiredProp', () => {
  const object: Record<string, string | undefined> = {};

  expect(() => {
    const { value = requiredProp('value') } = object;
    type Assertions = [Expect<Equal<typeof value, string>>];
  }).toThrowError(new Error('The prop "value" is required'));

  expect(() => {
    const { value = requiredProp() } = object;
    type Assertions = [Expect<Equal<typeof value, string>>];
  }).toThrowError(new Error('The prop "undefined" is required'));
});

test('flatten', () => {
  const flattened = flatten({
    foo: {
      bar: {
        baz: 1,
        qux: [1]
      }
    },
    bar: true,
    baz: 'hello'
  });

  expect(flattened).toEqual({
    bar: true,
    baz: 'hello',
    'foo-bar-baz': 1,
    'foo-bar-qux-0': 1
  });

  type Assertions = [
    Expect<Equal<typeof flattened, Record<string, string | number | boolean>>>
  ];
});
