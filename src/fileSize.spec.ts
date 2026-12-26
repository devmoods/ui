import { sizeText } from './fileSize';

test.each([
  [0, '0 byte'],
  [1023, '1,023 byte'],
  [1024, '1 kB'],
  [1536, '1.5 kB'],
  // Rounded to 1,024 of a unit, it is 1 of the next.
  [1024 ** 2 - 1, '1 MB'],
  [1023.9 * 1024, '1,023.9 kB'],
  [1024 ** 3 - 1, '1 GB'],
  // There is no bigger unit.
  [1024 ** 4, '1,024 GB'],
])('writes %d bytes as %s', (bytes, text) => {
  expect(sizeText(bytes, 'en')).toBe(text);
});
