import { removeNonNumeric, validateDate, validateEmail } from '../formats';

test('validateDate', () => {
  expect(validateDate(null)).toEqual(false);
  expect(validateDate(undefined)).toEqual(false);
  expect(validateDate('2020-01-01')).toEqual(true);
  expect(validateDate('2020-13-01')).toEqual(false);
  expect(validateDate('')).toEqual(false);
});

test('validateEmail', () => {
  expect(validateEmail('test@test.com')).toEqual(true);
  expect(validateEmail('t@t.t')).toEqual(true);
  expect(validateEmail('t@t')).toEqual(false);
  expect(validateEmail('test.@test.com')).toEqual(false);
  expect(validateEmail('')).toEqual(false);
  expect(validateEmail('test')).toEqual(false);
  expect(validateEmail(null)).toEqual(false);
  expect(validateEmail(undefined)).toEqual(false);
});

test('removeNonNumeric', () => {
  expect(removeNonNumeric(null)).toEqual('');
  expect(removeNonNumeric('123fdv45')).toEqual('12345');
  expect(removeNonNumeric(',.zfa10')).toEqual('10');
  expect(removeNonNumeric('10,0')).toEqual('100');
  expect(removeNonNumeric('10.00')).toEqual('1000');
});
