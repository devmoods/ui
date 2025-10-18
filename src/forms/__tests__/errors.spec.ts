import { joinErrors } from '../errors';

test('joinErrors()', () => {
  const errorMessages = {
    'error.one': 'error message one',
    'error.two': 'error message two',
    'error.with.arg': 'error {b} count {a}',
  };

  expect(joinErrors(['hello', 'world'], {})).toEqual('hello, world');
  expect(joinErrors(['error.one', 'error.two'], errorMessages)).toEqual(
    'error message one, error message two',
  );

  expect(
    joinErrors(
      ['error.one', { message: 'error.with.arg', args: { a: 1, b: 2 } }],
      errorMessages,
    ),
  ).toEqual('error message one, error 2 count 1');

  expect(joinErrors([{ message: 'errors.one', args: {} }], undefined)).toEqual(
    'errors.one',
  );

  expect(
    joinErrors([{ message: 'long missing {arg}', args: {} }], undefined),
  ).toEqual('long missing {arg}');

  expect(
    joinErrors(
      [{ message: 'long not missing {arg}', args: { arg: 1 } }],
      undefined,
    ),
  ).toEqual('long not missing 1');

  expect(joinErrors([{ message: '', args: {} }], undefined)).toEqual('');
});
