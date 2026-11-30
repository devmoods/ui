import { render } from '@testing-library/react';
import { createRef, type Ref, StrictMode } from 'react';

import {
  assignRef,
  cx,
  flatten,
  groupBy,
  indexByKey,
  requiredProp,
  toArray,
  useForkedRef,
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
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { value = requiredProp('value') } = object;

    // oxlint-disable-next-line no-unused-vars
    type Assertions = [Expect<Equal<typeof value, string>>];
  }).toThrow(new Error('The prop "value" is required'));

  expect(() => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { value = requiredProp() } = object;

    // oxlint-disable-next-line no-unused-vars
    type Assertions = [Expect<Equal<typeof value, string>>];
  }).toThrow(new Error('The prop "undefined" is required'));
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

  // oxlint-disable-next-line no-unused-vars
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

  // oxlint-disable-next-line no-unused-vars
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

  // oxlint-disable-next-line no-unused-vars
  type Assertions = [Expect<Equal<keyof typeof value, number>>];
});

test('indexByKey const', () => {
  const value = indexByKey([{ id: 1 }, { id: 2 }, { id: 3 }] as const, 'id');

  expect(value).toEqual({
    1: { id: 1 },
    2: { id: 2 },
    3: { id: 3 },
  });

  // oxlint-disable-next-line no-unused-vars
  type Assertions = [Expect<Equal<keyof typeof value, 1 | 2 | 3>>];
});

function ForkedDiv({ refs }: { refs: Ref<HTMLDivElement>[] }) {
  const ref = useForkedRef<HTMLDivElement>(...refs);
  return <div ref={ref} data-testid="node" />;
}

test('useForkedRef runs the cleanup a callback ref returns', () => {
  const cleanup = vi.fn();
  const callbackRef = vi.fn<(node: HTMLDivElement | null) => () => void>(
    () => cleanup,
  );

  const { unmount, getByTestId } = render(<ForkedDiv refs={[callbackRef]} />);
  const node = getByTestId('node');
  expect(callbackRef).toHaveBeenCalledTimes(1);
  expect(callbackRef).toHaveBeenCalledWith(node);

  unmount();
  expect(cleanup).toHaveBeenCalledTimes(1);
  expect(callbackRef).not.toHaveBeenCalledWith(null);
});

test('useForkedRef calls a callback ref with null when it returns nothing', () => {
  const callbackRef = vi.fn();
  const objectRef = createRef<HTMLDivElement>();

  const { unmount, getByTestId } = render(
    <ForkedDiv refs={[callbackRef, objectRef]} />,
  );
  const node = getByTestId('node');
  expect(callbackRef).toHaveBeenLastCalledWith(node);
  expect(objectRef.current).toBe(node);

  unmount();
  expect(callbackRef).toHaveBeenCalledTimes(2);
  expect(callbackRef).toHaveBeenLastCalledWith(null);
  expect(objectRef.current).toBe(null);
});

test('useForkedRef cleans up the old refs when a ref changes', () => {
  const oldCleanup = vi.fn();
  const oldRef = vi.fn<(node: HTMLDivElement | null) => () => void>(
    () => oldCleanup,
  );
  const newCleanup = vi.fn();
  const newRef = vi.fn<(node: HTMLDivElement | null) => () => void>(
    () => newCleanup,
  );
  const objectRef = createRef<HTMLDivElement>();

  const { rerender, unmount, getByTestId } = render(
    <ForkedDiv refs={[oldRef, objectRef]} />,
  );
  const node = getByTestId('node');

  rerender(<ForkedDiv refs={[newRef, objectRef]} />);
  expect(oldCleanup).toHaveBeenCalledTimes(1);
  expect(oldRef).toHaveBeenCalledTimes(1);
  expect(newRef).toHaveBeenCalledTimes(1);
  expect(newRef).toHaveBeenCalledWith(node);
  expect(newCleanup).not.toHaveBeenCalled();
  expect(objectRef.current).toBe(node);

  // The same refs again give the same forked ref, so nothing is called.
  rerender(<ForkedDiv refs={[newRef, objectRef]} />);
  expect(newRef).toHaveBeenCalledTimes(1);
  expect(newCleanup).not.toHaveBeenCalled();

  unmount();
  expect(oldCleanup).toHaveBeenCalledTimes(1);
  expect(newCleanup).toHaveBeenCalledTimes(1);
  expect(newRef).not.toHaveBeenCalledWith(null);
  expect(objectRef.current).toBe(null);
});

test('useForkedRef returns null when there are no refs', () => {
  let forked: unknown;
  function NoRefs() {
    forked = useForkedRef(null, undefined);
    return null;
  }
  render(<NoRefs />);
  expect(forked).toBe(null);
});

test('useForkedRef treats a value that is not a function as no cleanup', () => {
  // A short arrow function often returns the node by accident.
  const callbackRef = vi.fn((node: HTMLDivElement | null) => node);

  const { unmount } = render(
    <ForkedDiv refs={[callbackRef as unknown as Ref<HTMLDivElement>]} />,
  );
  unmount();
  expect(callbackRef).toHaveBeenCalledTimes(2);
  expect(callbackRef).toHaveBeenLastCalledWith(null);
});

test('useForkedRef runs the cleanup once per attach in StrictMode', () => {
  const cleanup = vi.fn();
  const callbackRef = vi.fn<(node: HTMLDivElement | null) => () => void>(
    () => cleanup,
  );

  const { unmount } = render(
    <StrictMode>
      <ForkedDiv refs={[callbackRef]} />
    </StrictMode>,
  );
  // StrictMode attaches, cleans up and attaches again.
  expect(callbackRef).toHaveBeenCalledTimes(2);
  expect(cleanup).toHaveBeenCalledTimes(1);

  unmount();
  expect(cleanup).toHaveBeenCalledTimes(2);
  expect(callbackRef).not.toHaveBeenCalledWith(null);
});

test('useForkedRef undoes the refs already set when a ref throws', () => {
  const cleanup = vi.fn();
  const first = vi.fn<(node: HTMLDivElement | null) => () => void>(
    () => cleanup,
  );
  const objectRef = createRef<HTMLDivElement>();
  const error = new Error('ref failed');
  const throwing = vi.fn((node: HTMLDivElement | null) => {
    if (node) {
      throw error;
    }
  });
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

  expect(() =>
    render(<ForkedDiv refs={[first, objectRef, throwing]} />),
  ).toThrow(error);
  expect(cleanup).toHaveBeenCalledTimes(1);
  expect(objectRef.current).toBe(null);
  consoleError.mockRestore();
});

test('assignRef sets callback and object refs', () => {
  expect(() => assignRef(null, 1)).not.toThrow();

  const callbackRef = vi.fn();
  assignRef(callbackRef, 1);
  expect(callbackRef).toHaveBeenCalledWith(1);

  const objectRef = createRef<number>();
  assignRef(objectRef, 2);
  expect(objectRef.current).toBe(2);

  expect(() => assignRef(Object.freeze({ current: 0 }), 3)).toThrow(
    'Cannot assign value "3"',
  );
});
