import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import ifThenSchema from './fixtures/if-then.json';
import loginFormSchema from './fixtures/login-form.json';
import { TestFormRenderer, renderWithFormConfig } from './test-utils';

import {
  FormConfigProvider,
  useFormRenderer,
  useRevealErrors,
} from '../context';
import { Form, type FormProps, SubmissionError } from '../Form';
import {
  type FormRendererProps,
  type ObjectSchema,
  type SubmitHandler,
} from '../types';
import { widgets } from '../widgets-dom';

const defaultProps: FormProps<ObjectSchema> = {
  onSubmit: async () => {},
  component: TestFormRenderer,
  initialValues: {},
  schema: loginFormSchema as ObjectSchema[],
};

test('<Form /> should accept a render callback', () => {
  const renderFn = vi.fn().mockImplementation(() => null);

  renderWithFormConfig(
    <Form {...defaultProps} component={undefined} render={renderFn} />,
  );

  expect(renderFn).toHaveBeenCalled();
});

test('<Form /> should throw if neither render nor component is provided', () => {
  // eslint-disable-next-line no-console
  console.error = vi.fn();
  expect(() => {
    renderWithFormConfig(
      <Form
        {...defaultProps}
        render={undefined}
        component={undefined}
        element={undefined}
      />,
    );
  }).toThrow();
});

test('<Form /> should throw if render AND component is defined', () => {
  // eslint-disable-next-line no-console
  console.error = vi.fn();
  expect(() => {
    renderWithFormConfig(<Form {...defaultProps} render={vi.fn()} />);
  }).toThrow();
});

test('<Form /> should call onSubmit', async () => {
  const onSubmit = vi.fn();
  renderWithFormConfig(
    <Form
      {...defaultProps}
      onSubmit={onSubmit}
      component={undefined}
      element={<TestFormRendererElement />}
    />,
  );

  function TestFormRendererElement() {
    const formProps = useFormRenderer();
    return <TestFormRenderer {...formProps} />;
  }

  await userEvent.click(screen.getByText('Submit'));

  expect(onSubmit).toHaveBeenCalledWith({
    errors: { email: ['errors.required'], _all: [] },
    isValid: false,
    values: { email: '' },
  });
});

test('<Form /> should call onSubmit w/ no errors for valid forms', async () => {
  const onSubmit = vi.fn();
  renderWithFormConfig(<Form {...defaultProps} onSubmit={onSubmit} />);

  await userEvent.type(screen.getByLabelText('Email'), 'test@example.com');
  await userEvent.click(screen.getByText('Submit'));

  expect(onSubmit).toHaveBeenCalledWith({
    errors: { email: [], _all: [] },
    isValid: true,
    values: { email: 'test@example.com' },
  });
});

test('<Form /> should do nothing when disabled', () => {
  const onSubmit = vi.fn();
  const onFormValuesChanged = vi.fn();

  renderWithFormConfig(
    <Form
      {...defaultProps}
      onSubmit={onSubmit}
      onFormValuesChanged={onFormValuesChanged}
      disabled
    />,
  );

  userEvent.type(screen.getByLabelText('Email'), 'test@example.com');
  userEvent.click(screen.getByText('Submit'));

  expect(onFormValuesChanged).toHaveBeenCalledTimes(1);
  expect(onSubmit).not.toHaveBeenCalled();
});

test('<Form /> should call onFormValuesChanged on mount and update', async () => {
  const onFormValuesChanged = vi.fn();

  renderWithFormConfig(
    <Form {...defaultProps} onFormValuesChanged={onFormValuesChanged} />,
  );

  const user = userEvent.setup();
  await user.click(screen.getByLabelText('Email'));
  await user.paste('test@example.com');

  expect(onFormValuesChanged).toHaveBeenCalledTimes(2);
  expect(onFormValuesChanged.mock.calls).toEqual([
    [{ email: '' }],
    [{ email: 'test@example.com' }],
  ]);
});

test('<Form /> should remove redundant values on submit', async () => {
  const onSubmit = vi.fn();

  renderWithFormConfig(
    <Form
      {...defaultProps}
      onSubmit={onSubmit}
      schema={ifThenSchema as ObjectSchema[]}
    />,
  );

  await userEvent.click(screen.getByLabelText('Yes'));
  await userEvent.type(
    screen.getByLabelText('What is on your mind?'),
    'Hello World',
  );
  await userEvent.click(screen.getByText('Submit'));

  await userEvent.click(screen.getByLabelText('No'));
  await userEvent.click(screen.getByText('Submit'));

  expect(onSubmit).toHaveBeenCalledWith({
    errors: {
      needToTalk: [],
      description: [],
      _all: [],
    },
    isValid: true,
    values: {
      needToTalk: true,
      description: 'Hello World',
    },
  });

  expect(onSubmit).toHaveBeenLastCalledWith({
    errors: {
      needToTalk: [],
      _all: [],
    },
    isValid: true,
    values: {
      needToTalk: false,
    },
  });
});

test('<Form /> handle SubmissionError inside onSubmit', async () => {
  const schema: ObjectSchema = {
    properties: { name: { type: 'string' } },
    required: ['name'],
  };

  const onSubmit: SubmitHandler<typeof schema> = () => {
    throw new SubmissionError({ fromServer: 'invalid' });
  };

  let last: FormRendererProps<typeof schema>;
  renderWithFormConfig(
    <Form
      {...defaultProps}
      schema={schema}
      onSubmit={onSubmit}
      component={undefined}
      render={(props) => {
        last = props;
        return <TestFormRenderer {...props} />;
      }}
    />,
  );

  await userEvent.type(screen.getByRole('textbox'), 'test');
  await userEvent.click(screen.getByRole('button'));

  // @ts-expect-error last is defined
  expect(last.submissionState).toEqual('failed');
  // @ts-expect-error last is defined
  expect(last.submissionErrors).toEqual({ fromServer: 'invalid' });
  // @ts-expect-error last is defined
  last.clearSubmission();
  await new Promise((resolve) => setTimeout(resolve, 500));

  // @ts-expect-error last is defined
  expect(last.submissionState).toEqual('not-submitted');
  // @ts-expect-error last is defined
  expect(last.submissionErrors).toEqual({});
});

test('<Form /> handle return false inside onSubmit', async () => {
  const schema: ObjectSchema = {
    properties: { name: { type: 'string' } },
    required: ['name'],
  };

  const onSubmit: SubmitHandler<typeof schema> = () => {
    return false;
  };

  let last: FormRendererProps<typeof schema>;
  renderWithFormConfig(
    <Form
      {...defaultProps}
      schema={schema}
      onSubmit={onSubmit}
      component={undefined}
      render={(props) => {
        last = props;
        return <TestFormRenderer {...props} />;
      }}
    />,
  );

  await userEvent.type(screen.getByRole('textbox'), 'test');
  await userEvent.click(screen.getByRole('button'));

  await new Promise((resolve) => setTimeout(resolve, 500));

  // @ts-expect-error last is defined
  expect(last.submissionState).toEqual('failed');
  // @ts-expect-error last is defined
  expect(last.submissionErrors).toEqual({});
});

test('<Form /> handle any Error inside onSubmit', async () => {
  const schema: ObjectSchema = {
    properties: { name: { type: 'string' } },
    required: ['name'],
  };

  const onSubmit: SubmitHandler<typeof schema> = () => {
    throw new Error('Connection failed');
  };

  let last: FormRendererProps<typeof schema>;
  renderWithFormConfig(
    <Form
      {...defaultProps}
      schema={schema}
      onSubmit={onSubmit}
      component={undefined}
      render={(props) => {
        last = props;
        return <TestFormRenderer {...props} />;
      }}
    />,
  );

  await userEvent.type(screen.getByRole('textbox'), 'test');
  await userEvent.click(screen.getByRole('button'));

  await new Promise((resolve) => setTimeout(resolve, 500));

  // @ts-expect-error last is defined
  expect(last.submissionState).toEqual('failed');
  // @ts-expect-error last is defined
  expect(last.submissionErrors).toEqual({});
});

test('<Form /> communicate reveal errors', async () => {
  const schema: ObjectSchema[] = [
    {
      properties: {
        name: {
          type: 'string',
          minLength: 3,
          format: 'email',
          $bitiforms: {
            errorMessages: { 'errors.required': 'fill in a name' },
          },
        },
      },
      required: ['name'],
    },
  ];

  function Widget() {
    const revealErrors = useRevealErrors();
    return <>{revealErrors.value && 'fill in a name'}</>;
  }

  render(
    <Form
      {...defaultProps}
      schema={schema}
      component={undefined}
      render={(props) => {
        return (
          <>
            <button onClick={() => props.revealAllErrors(true)} type="button">
              Reveal errors
            </button>
            <Widget />
          </>
        );
      }}
    />,
  );

  expect(screen.queryByText('fill in a name')).not.toBeInTheDocument();
  await userEvent.click(screen.getByText('Reveal errors'));
  expect(screen.getByText('fill in a name')).toBeInTheDocument();
});

test('<Form /> takes new initialValues until a value is changed', async () => {
  const user = userEvent.setup();
  function EmailForm({ email }: { email: string }) {
    return (
      <Form
        {...defaultProps}
        schema={loginFormSchema[0] as ObjectSchema}
        initialValues={{ email }}
      />
    );
  }

  const result = renderWithFormConfig(<EmailForm email="a@example.com" />);
  const input = screen.getByLabelText('Email');
  expect(input).toHaveValue('a@example.com');

  result.rerender(
    <FormConfigProvider widgets={widgets}>
      <EmailForm email="b@example.com" />
    </FormConfigProvider>,
  );
  expect(input).toHaveValue('b@example.com');

  await user.type(input, '!');
  result.rerender(
    <FormConfigProvider widgets={widgets}>
      <EmailForm email="c@example.com" />
    </FormConfigProvider>,
  );
  expect(input).toHaveValue('b@example.com!');
});

test('<Form /> starts empty when initialValues change to null', () => {
  const props = { ...defaultProps, schema: loginFormSchema[0] as ObjectSchema };
  const result = renderWithFormConfig(
    <Form {...props} initialValues={{ email: 'a@example.com' }} />,
  );

  result.rerender(
    <FormConfigProvider widgets={widgets}>
      <Form {...props} initialValues={null} />
    </FormConfigProvider>,
  );
  expect(screen.getByLabelText('Email')).toHaveValue('');
});
