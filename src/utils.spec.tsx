import { requiredProp } from './utils';

type Expect<T extends true> = T;

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y
  ? 1
  : 2
  ? true
  : false;

test('requiredProp', () => {
  const object: Record<string, string | undefined> = {};

  expect(() => {
    const { value = requiredProp('value') } = object;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    type Assertions = [Expect<Equal<typeof value, string>>];
  }).toThrowError(new Error('The prop "value" is required'));

  expect(() => {
    const { value = requiredProp() } = object;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    type Assertions = [Expect<Equal<typeof value, string>>];
  }).toThrowError(new Error('The prop "undefined" is required'));
});
