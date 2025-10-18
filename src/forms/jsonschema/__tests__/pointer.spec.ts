import {
  JsonPointer,
  getObjectValueAtPath,
  updateObjectValueAtPath,
} from '../pointer';

test('JsonPointer.from', () => {
  expect(JsonPointer.from('').toString()).toEqual('');
  expect(JsonPointer.from('/users/1/name').toString()).toEqual('/users/1/name');
  expect(JsonPointer.from('users/1/name').toString()).toEqual('/users/1/name');
});

test('JsonPointer.toPath', () => {
  expect(JsonPointer.from('/users/0/name').toPath()).toEqual([
    'users',
    '0',
    'name',
  ]);

  expect(JsonPointer.from('').toPath()).toEqual([]);
  expect(JsonPointer.from('/').toPath()).toEqual(['']);
});

test('getObjectValueAtPath()', () => {
  const object = { a: '1', b: [], c: true, d: { da: [{ da0: 'test' }] } };

  expect(getObjectValueAtPath(object, '')).toEqual(object);
  expect(getObjectValueAtPath(object, JsonPointer.from(''))).toEqual(object);

  expect(getObjectValueAtPath(object, '/d/da/0')).toEqual({ da0: 'test' });
  expect(getObjectValueAtPath(object, '/d/da/0/da0')).toEqual('test');
  expect(getObjectValueAtPath(object, '/a')).toEqual('1');
  expect(getObjectValueAtPath(object, '/b')).toEqual([]);
  expect(getObjectValueAtPath(object, '/c')).toEqual(true);
  expect(getObjectValueAtPath(object, '/e/f/g/0/h')).toEqual(undefined);

  const examples = {
    foo: ['bar', 'baz'],
    '': 0,
    'a/b': 1,
    'c%d': 2,
    'e^f': 3,
    'g|h': 4,
    'i\\j': 5,
    'k"l': 6,
    ' ': 7,
    'm~n': 8,
  };

  expect(getObjectValueAtPath(examples, '')).toEqual(examples);
  expect(getObjectValueAtPath(examples, '/foo')).toEqual(['bar', 'baz']);
  expect(getObjectValueAtPath(examples, '/foo/0')).toEqual('bar');
  expect(getObjectValueAtPath(examples, '/')).toEqual(0);
  expect(getObjectValueAtPath(examples, '/a~1b')).toEqual(1);
  expect(getObjectValueAtPath(examples, '/c%d')).toEqual(2);
  expect(getObjectValueAtPath(examples, '/e^f')).toEqual(3);
  expect(getObjectValueAtPath(examples, '/g|h')).toEqual(4);
  expect(getObjectValueAtPath(examples, '/i\\j')).toEqual(5);
  expect(getObjectValueAtPath(examples, '/k"l')).toEqual(6);
  expect(getObjectValueAtPath(examples, '/ ')).toEqual(7);
  expect(getObjectValueAtPath(examples, '/m~0n')).toEqual(8);
});

test('updateObjectValueAtPath()', () => {
  const object = { a: '1', b: [], c: true, d: { da: [{ da0: 'test' }] } };

  expect(
    updateObjectValueAtPath(object, '/d/da/0', { ab: 'c' }).d.da[0],
  ).toEqual({
    ab: 'c',
  });

  expect(
    updateObjectValueAtPath(object, '/d/da/0/da0', 'abc').d.da[0].da0,
  ).toEqual('abc');
  expect(updateObjectValueAtPath(object, '/a', 'test').a).toEqual('test');
  expect(updateObjectValueAtPath(object, '/b', [1, 2]).b).toEqual([1, 2]);
  expect(updateObjectValueAtPath(object, '/c', false).c).toEqual(false);

  expect(updateObjectValueAtPath(object, '/b', [1, 2, 3])).not.toBe(object);
  expect(updateObjectValueAtPath(object, '', { ...object })).not.toBe(object);

  expect(
    updateObjectValueAtPath<number[]>(object, '/b', (value) =>
      value.concat([1]),
    ).b,
  ).toEqual([1]);

  expect(updateObjectValueAtPath({ a: true }, '', { b: 1 })).toEqual({ b: 1 });
  expect(updateObjectValueAtPath({ a: true }, '', {})).toEqual({});
  expect(
    updateObjectValueAtPath<{ [key: string]: unknown }>(
      { a: true },
      '',
      (val) => ({
        ...val,
        b: true,
      }),
    ),
  ).toEqual({ a: true, b: true });

  expect(updateObjectValueAtPath({}, JsonPointer.from(''), {})).toEqual({});
  expect(updateObjectValueAtPath({}, JsonPointer.from('/a/b/c'), {})).toEqual({
    a: { b: { c: {} } },
  });
});
