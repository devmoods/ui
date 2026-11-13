import { act, renderHook } from '@testing-library/react';
import { type SyntheticEvent } from 'react';

import { renderWithFormConfig } from './test-utils';

import { Field } from '../Field';
import { useForm } from '../Form';
import { defineSchema } from '../types';

test('useForm applies zero limits to conditional branches and submission', async () => {
  const schema = defineSchema({
    type: 'object',
    properties: { previousClaims: { type: 'integer', minimum: 0 } },
    if: { properties: { previousClaims: { type: 'integer', maximum: 0 } } },
    then: { properties: { noClaims: { type: 'boolean', const: true } } },
    else: { properties: { noClaims: { type: 'boolean', const: false } } },
  });
  const onSubmit = vi.fn();
  const { result } = renderHook(() =>
    useForm({ schema, initialValues: { previousClaims: 1 }, onSubmit }),
  );

  expect(result.current[0].values.noClaims).toBe(false);
  act(() => result.current[1].updateValues('/previousClaims', () => 0));
  expect(result.current[0].values.noClaims).toBe(true);
  act(() => result.current[1].updateValues('/previousClaims', () => 1));
  expect(result.current[0].values.noClaims).toBe(false);

  const event = {
    preventDefault: vi.fn(),
  } as unknown as SyntheticEvent<HTMLFormElement>;
  act(() => result.current[1].updateValues('/previousClaims', () => -1));
  await act(async () => result.current[0].onSubmit(event));
  expect(onSubmit).toHaveBeenLastCalledWith(
    expect.objectContaining({
      isValid: false,
      errors: expect.objectContaining({
        previousClaims: [{ message: 'errors.minimum', args: { minimum: 0 } }],
      }),
    }),
  );
  act(() => result.current[1].updateValues('/previousClaims', () => 0));
  await act(async () => result.current[0].onSubmit(event));
  expect(onSubmit).toHaveBeenLastCalledWith(
    expect.objectContaining({ isValid: true }),
  );
});

test('useForm revalidates conditional required fields before submission', async () => {
  const schema = defineSchema({
    type: 'object',
    properties: {
      company: { type: 'boolean' },
      companyName: { type: 'string' },
    },
    if: { properties: { company: { const: true } } },
    then: { required: ['companyName'] },
  });
  const onSubmit = vi.fn(() => false);
  const { result } = renderHook(() =>
    useForm({ schema, initialValues: { company: false }, onSubmit }),
  );
  const event = {
    preventDefault: vi.fn(),
  } as unknown as SyntheticEvent<HTMLFormElement>;

  expect(result.current[0].errors.companyName).toEqual([]);

  act(() => result.current[1].updateValues('/company', () => true));
  expect(result.current[0].errors.companyName).toEqual(['errors.required']);
  await act(async () => result.current[0].onSubmit(event));
  expect(onSubmit).toHaveBeenLastCalledWith(
    expect.objectContaining({
      isValid: false,
      values: { company: true, companyName: '' },
    }),
  );

  act(() => result.current[1].updateValues('/company', () => false));
  expect(result.current[0].errors.companyName).toEqual([]);
  await act(async () => result.current[0].onSubmit(event));
  expect(onSubmit).toHaveBeenLastCalledWith(
    expect.objectContaining({ isValid: true }),
  );
});

test('useForm', () => {
  const schema = defineSchema({
    type: 'object',
    properties: {
      title: { type: 'string' },
    },
  });

  function App() {
    const [{ onSubmit, steps }] = useForm({
      name: 'test-1',
      schema,
    });

    return (
      <form onSubmit={onSubmit} noValidate>
        {steps.flatMap((step) => {
          return Object.keys(step.fields).map((field) => {
            return (
              <Field
                key={field}
                {...step.fields[field as keyof typeof step.fields]}
              />
            );
          });
        })}

        <button type="submit">Submit</button>
      </form>
    );
  }

  const { container } = renderWithFormConfig(<App />);

  expect(container.firstChild).toMatchInlineSnapshot(`
    <form
      novalidate=""
    >
      <div
        data-error="false"
      >
        <input
          aria-invalid="false"
          autocomplete="on"
          id="form-test-1-title"
          name="title"
          type="text"
          value=""
        />
      </div>
      <button
        type="submit"
      >
        Submit
      </button>
    </form>
  `);
});
