import {
  type SchemaValidator,
  mergeObjectSchemas,
  populateValues,
  removeRedundantValues,
  resolveBaseSchema,
} from './jsonschema';
import { type Errors, type ObjectSchema, type SchemaValueType } from './types';

// Internal shared pipeline used by useForm and performance benchmarks.
export function computeWorkingValues<T extends ObjectSchema>(
  baseSchema: T | T[],
  prevValues: Partial<SchemaValueType<T>> | null | undefined,
  shouldRemoveRedundantValues: boolean,
  validator: SchemaValidator,
) {
  const steps = resolveBaseSchema(baseSchema, prevValues);
  const workingSchema = mergeObjectSchemas(steps);

  type WorkingSchema = typeof workingSchema;

  let values = populateValues(
    workingSchema,
    prevValues as SchemaValueType<WorkingSchema>,
  );
  if (shouldRemoveRedundantValues) {
    values = removeRedundantValues<WorkingSchema>(workingSchema, values);
  }

  const errors = validator.validateSchema(workingSchema, values) as Errors<T>;

  return { steps, values, errors } as {
    steps: ObjectSchema[];
    values: SchemaValueType<T>;
    errors: Errors<T>;
  };
}
