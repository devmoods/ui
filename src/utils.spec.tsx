import { Button } from './Button';
import {
  cx,
  flatten,
  forwardRefWithAs,
  groupBy,
  indexByKey,
  requiredProp,
  toArray,
} from './utils';

type Expect<T extends true> = T;

type Equal<X, Y> =
  (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2
    ? true
    : false;

test('cx', () => {
  expect(cx()).toEqual('');
  expect(cx('foo', 'bar', 'baz')).toEqual('foo bar baz');
  expect(cx(['foo', 'bar', 'baz'])).toEqual('foo bar baz');
  // eslint-disable-next-line no-constant-binary-expression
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
        qux: [1],
      },
    },
    bar: true,
    baz: 'hello',
  });

  expect(flattened).toEqual({
    bar: true,
    baz: 'hello',
    'foo-bar-baz': 1,
    'foo-bar-qux-0': 1,
  });

  type Assertions = [
    Expect<Equal<typeof flattened, Record<string, string | number | boolean>>>,
  ];
});

test('groupBy simple array', () => {
  const values = [
    { name: 'A', group: 1 },
    { name: 'B', group: 2 },
    { name: 'C', group: 1 },
  ];

  const grouped = groupBy(values, (n) => n.group);

  expect(grouped).toEqual({
    1: [values[0], values[2]],
    2: [values[1]],
  });
});

test('groupBy simple array', () => {
  const values = [1, 2, 3, 4, 5, 6];

  const grouped = groupBy(values, (n) => (n % 2 === 0 ? 'even' : 'odd'));

  expect(grouped).toEqual({
    even: [2, 4, 6],
    odd: [1, 3, 5],
  });

  type Assertions = [
    Expect<Equal<typeof grouped, Record<'even' | 'odd', number[]>>>,
  ];
});

test('toArray', () => {
  const value = 'hello';
  expect(toArray(value)).toEqual([value]);
  expect(toArray([value])).toEqual([value]);
});

test('indexByKey', () => {
  const value = indexByKey([{ id: 1 }, { id: 2 }, { id: 3 }], 'id');

  expect(value).toEqual({
    1: { id: 1 },
    2: { id: 2 },
    3: { id: 3 },
  });

  type Assertions = [Expect<Equal<keyof typeof value, number>>];
});

test('indexByKey const', () => {
  const value = indexByKey([{ id: 1 }, { id: 2 }, { id: 3 }] as const, 'id');

  expect(value).toEqual({
    1: { id: 1 },
    2: { id: 2 },
    3: { id: 3 },
  });

  type Assertions = [Expect<Equal<keyof typeof value, 1 | 2 | 3>>];
});

test('forwardRefWithAs', () => {
  interface LinkProps {
    to: '/' | '/about';
  }

  const Link = forwardRefWithAs<LinkProps, 'a'>(function Link(
    { as: Component = 'a', to, ...props },
    ref,
  ) {
    return <Component ref={ref} {...props} href={to} />;
  });

  const content = (
    <>
      {/* @ts-expect-error: test error */}
      <Button href="" />
      <Button variant="contained" />
      {/* @ts-expect-error: test error */}
      <Button as={Link} />
      <Button as={Link} to="/about" />
      {/* @ts-expect-error: test error */}
      <Button as={Link} to="/illegal" />
    </>
  );

  expect(content).toBeDefined();
});
