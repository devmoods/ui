import { describe, expect, it } from 'vitest';

import { fixtureFactories } from './fixtures';

import { computeWorkingValues } from '../computeWorkingValues';
import { hasErrors } from '../errors';
import { createSchemaValidator } from '../jsonschema/validator';

describe('benchmark fixtures', () => {
  for (const createFixture of fixtureFactories) {
    it(`${createFixture().name} starts valid and exercises a real invalidating edit`, () => {
      const fixture = createFixture();
      const original = structuredClone(fixture.values);
      const validator = createSchemaValidator();
      const initial = computeWorkingValues(
        fixture.schema,
        fixture.values,
        false,
        validator,
      );
      expect(hasErrors(initial.errors)).toBe(false);

      const edited = fixture.edit(initial.values, 0);
      expect(edited).not.toBe(initial.values);
      expect(edited).not.toEqual(initial.values);
      const next = computeWorkingValues(
        fixture.schema,
        edited,
        false,
        validator,
      );
      expect(hasErrors(next.errors)).toBe(true);
      expect(fixture.values).toEqual(original);

      const submitted = computeWorkingValues(
        fixture.schema,
        next.values,
        true,
        validator,
      );
      expect(hasErrors(submitted.errors)).toBe(true);

      // The next edit restores validity, keeping error counts bounded across
      // iterations regardless of how fast an implementation runs.
      const restored = fixture.edit(next.values, 1);
      expect(restored).not.toEqual(next.values);
      expect(
        hasErrors(
          computeWorkingValues(fixture.schema, restored, false, validator)
            .errors,
        ),
      ).toBe(false);
    });
  }
});
