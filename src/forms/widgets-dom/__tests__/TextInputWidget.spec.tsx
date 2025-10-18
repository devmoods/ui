import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { RevealErrorsContext } from '../..';
import { TextInputWidget, type TextInputWidgetProps } from '../TextInputWidget';

const defaultProps: TextInputWidgetProps = {
  id: 'email',
  name: 'email',
  path: 'email',
  onChange: () => {},
  errors: [],
  value: '',
  schema: {
    type: 'string',
  },
  texts: {},
};

test('<TextInputWidget /> should render type="text" by default', () => {
  render(<TextInputWidget {...defaultProps} />);

  const input = screen.getByRole('textbox') as HTMLInputElement;
  expect(input.type).toEqual('text');
});

test('<TextInputWidget /> should render type="email" when `format` is `email`', () => {
  render(
    <TextInputWidget
      {...defaultProps}
      schema={{
        type: 'string',
        format: 'email',
      }}
    />,
  );

  const input = screen.getByRole('textbox') as HTMLInputElement;
  expect(input.type).toEqual('email');
});

test('<TextInputWidget /> should show errors when touched', async () => {
  render(
    <TextInputWidget
      {...defaultProps}
      schema={{
        type: 'string',
      }}
      errors={['errors.required']}
    />,
  );

  const user = userEvent.setup();
  await user.click(screen.getByRole('textbox'));
  await user.tab();

  await screen.findByText('errors.required');
});

test('<TextInputWidget /> should not show errors when neither touched nor reveal all', () => {
  render(
    <TextInputWidget
      {...defaultProps}
      schema={{
        type: 'string',
      }}
      errors={['errors.required']}
    />,
  );

  expect(screen.queryByText('errors.required')).not.toBeInTheDocument();
});

test('<TextInputWidget /> should show errors when forceShowError', () => {
  render(
    <RevealErrorsContext.Provider value>
      <TextInputWidget
        {...defaultProps}
        schema={{ type: 'string' }}
        errors={['errors.required']}
      />{' '}
    </RevealErrorsContext.Provider>,
  );

  expect(screen.queryByText('errors.required')).toBeInTheDocument();
});

test('<TextInputWidget /> should read errors from texts', () => {
  render(
    <RevealErrorsContext.Provider value>
      <TextInputWidget
        {...defaultProps}
        errors={['errors.required']}
        texts={{ 'errors.required': 'field is required' }}
      />
    </RevealErrorsContext.Provider>,
  );

  expect(screen.queryByText('field is required')).toBeInTheDocument();
});

test('<TextInputWidget /> should have autocomplete enabled by default', () => {
  render(<TextInputWidget {...defaultProps} />);

  expect(screen.getByRole('textbox')).toHaveAttribute('autocomplete', 'on');
});

test('<TextInputWidget /> should have autocomplete enabled when schema contains autoComplete=true in $bitiforms', () => {
  render(
    <TextInputWidget
      {...defaultProps}
      schema={{
        ...defaultProps.schema,
        $bitiforms: {
          ...defaultProps.schema.$bitiforms,
          autoComplete: true,
        },
      }}
    />,
  );

  expect(screen.getByRole('textbox')).toHaveAttribute('autocomplete', 'on');
});

test('<TextInputWidget /> should have autocomplete disabled when schema contains autoComplete=false in $bitiforms', () => {
  render(
    <TextInputWidget
      {...defaultProps}
      schema={{
        ...defaultProps.schema,
        $bitiforms: {
          ...defaultProps.schema.$bitiforms,
          autoComplete: false,
        },
      }}
    />,
  );

  expect(screen.getByRole('textbox')).toHaveAttribute('autocomplete', 'off');
});

test('<TextInputWidget /> should set formats from format map', () => {
  render(
    <TextInputWidget
      {...defaultProps}
      schema={{
        ...defaultProps.schema,
        format: 'email',
      }}
    />,
  );

  expect(screen.getByRole('textbox')).toHaveAttribute('type', 'email');
});

test('<TextInputWidget /> should set formats from format map', () => {
  render(
    <TextInputWidget
      {...defaultProps}
      schema={{
        ...defaultProps.schema,
        format: 'weird-unknown-format',
      }}
    />,
  );

  expect(screen.getByRole('textbox')).toHaveAttribute('type', 'text');
});

test('<TextInputWidget /> should show description', async () => {
  render(
    <TextInputWidget
      {...defaultProps}
      schema={{
        type: 'string',
        description: 'Explanation',
      }}
    />,
  );

  expect(screen.getByRole('textbox')).toHaveAttribute(
    'aria-describedby',
    'email_description',
  );

  await screen.findByText('Explanation');
});
