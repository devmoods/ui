import { renderWithFormConfig } from './test-utils';

import { Field } from '../Field';
import { useForm } from '../Form';
import { defineSchema } from '../types';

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
