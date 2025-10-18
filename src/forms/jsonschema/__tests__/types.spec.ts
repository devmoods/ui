import {
  type ArraySchemaValue,
  type ObjectSchema,
  type StringSchema,
} from '../../types';

test('ArraySchemaValue', () => {
  assertType<ArraySchemaValue<ObjectSchema<{ foo: StringSchema }>>>([
    { _id: 1, foo: 'bar' },
  ]);
});
