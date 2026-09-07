import { resolve } from 'node:path';

import { describe, expect, test } from 'vitest';

import {
  fixtureFactories,
  isDeepEqual,
  computeWorkingValues,
  hasErrors,
  mergeObjectSchemas,
  resolveBaseSchema,
  createSchemaValidator,
} from './runtime';

const modes = [
  'validate-unchanged',
  'validate-edit',
  'update',
  'initialize',
  'submit',
] as const;
const options = {
  time: 500,
  warmupTime: 200,
  iterations: 20,
  warmupIterations: 10,
};
const baseline = process.env.FORMS_BENCH_BASELINE;
const output = process.env.FORMS_BENCH_OUTPUT;

if (baseline && output && resolve(baseline) === resolve(output)) {
  throw new Error(
    'Use different FORMS_BENCH_BASELINE and FORMS_BENCH_OUTPUT directories.',
  );
}

for (const createFixture of fixtureFactories) {
  describe(createFixture().name, () => {
    for (const mode of modes) {
      test(mode, async ({ bench }) => {
        const fixture = createFixture();
        const validator = createSchemaValidator();
        let state = computeWorkingValues(
          fixture.schema,
          fixture.values,
          false,
          validator,
        );
        expect(hasErrors(state.errors)).toBe(false);
        let iteration = 0;
        let input = state.values;
        let schema = mergeObjectSchemas(state.steps);
        let result: unknown;

        const current = bench(
          'current',
          {
            writeResult: output
              ? `${output}/${fixture.name}-${mode}.json`
              : undefined,
            // Isolate validation from immutable edits and conditional resolution.
            beforeEach:
              mode === 'validate-edit'
                ? () => {
                    input = fixture.edit(input, iteration++);
                    schema = mergeObjectSchemas(
                      resolveBaseSchema(fixture.schema, input),
                    );
                  }
                : undefined,
          },
          () => {
            if (mode === 'validate-unchanged' || mode === 'validate-edit') {
              result = validator.validateSchema(schema, input);
            } else if (mode === 'initialize') {
              result = computeWorkingValues(
                fixture.schema,
                fixture.values,
                false,
                createSchemaValidator(),
              );
            } else if (mode === 'submit') {
              result = computeWorkingValues(
                fixture.schema,
                state.values,
                true,
                validator,
              );
            } else {
              const edited = fixture.edit(state.values, iteration++);
              const next = computeWorkingValues(
                fixture.schema,
                edited,
                false,
                validator,
              );
              // Match useForm's post-computation comparisons and reference reuse.
              if (isDeepEqual(next.steps, state.steps)) {
                next.steps = state.steps;
              }
              if (isDeepEqual(next.values, edited)) {
                next.values = edited;
              }
              if (isDeepEqual(next.errors, state.errors)) {
                next.errors = state.errors;
              }
              state = next;
              result = next;
            }
          },
        );

        if (baseline) {
          await bench.compare(
            bench.from('baseline', `${baseline}/${fixture.name}-${mode}.json`),
            current,
            options,
          );
        } else {
          await current.run(options);
        }
        expect(result).toBeDefined();
      });
    }
  });
}
