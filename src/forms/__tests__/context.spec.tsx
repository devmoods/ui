import { render } from '@testing-library/react';

import { renderWithFormConfig } from './test-utils';

import {
  useFormConfig,
  useFormValues,
  useUpdateValues,
  FormConfigProvider,
} from '../context';
import { Field } from '../Field';
import { Form } from '../Form';
import { type ObjectSchema } from '../types';

const schema: ObjectSchema = {
  type: 'object',
  allOf: [
    {
      type: 'object',
      properties: {
        orderType: {
          type: 'string',
          enum: ['SELL', 'BUY'],
        },
      },
      required: [],
    },
  ],
};

test('<FormConfigProvider />', () => {
  const { container } = renderWithFormConfig(
    <Form
      name="test-1"
      schema={schema}
      render={(props) => (
        <form onSubmit={props.onSubmit}>
          <Field {...props.steps[0].fields.orderType} />
          <button type="submit">Submit</button>
        </form>
      )}
    />,
  );

  expect(container.firstChild).toMatchSnapshot();
});

test('<FormConfigProvider /> custom resolveWidget', () => {
  // All inputs will resolve to this fake component
  const TestDiv = () => <span>FakeTestInput</span>;

  const { container } = render(
    <FormConfigProvider resolveWidget={() => TestDiv}>
      <Form
        name="test-1"
        schema={schema}
        render={(props) => (
          <form onSubmit={props.onSubmit}>
            <Field {...props.steps[0].fields.orderType} />
            <button type="submit">Submit</button>
          </form>
        )}
      />
    </FormConfigProvider>,
  );

  expect(container.firstChild).toMatchInlineSnapshot(`
    <form>
      <span>
        FakeTestInput
      </span>
      <button
        type="submit"
      >
        Submit
      </button>
    </form>
  `);
});

test('<FormConfigProvider /> keeps the default of a text that is undefined', () => {
  function Texts() {
    const { texts } = useFormConfig();
    return (
      <>
        {texts['boolean.yes']}, {texts['boolean.no']}
      </>
    );
  }

  const { container } = render(
    <FormConfigProvider
      texts={{ 'boolean.yes': undefined, 'boolean.no': 'Nei' }}
    >
      <Texts />
    </FormConfigProvider>,
  );

  expect(container).toHaveTextContent('Yes, Nei');
});

test('useFormValues', () => {
  let rendered: any;
  function Widget() {
    const values = useFormValues();
    // eslint-disable-next-line react-hooks/globals
    rendered = values;
    return <></>;
  }

  render(
    <Form
      name="test"
      initialValues={{ name: 'test' }}
      schema={{ type: 'object', properties: { name: { type: 'string' } } }}
      render={() => <Widget />}
    />,
  );

  expect(rendered).toEqual({ name: 'test' });
});

test('useUpdateValues must be wrapped in context', () => {
  function Widget() {
    useUpdateValues('path/to/s');
    return <></>;
  }

  // eslint-disable-next-line no-console
  console.error = vi.fn();

  expect(() => {
    render(<Widget />);
  }).toThrow();
});
