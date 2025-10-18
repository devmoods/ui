import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { CheckboxWidget, type CheckboxWidgetProps } from '../CheckboxWidget';

const defaultProps: CheckboxWidgetProps = {
  onChange: () => {},
  errors: [],
  value: null,
  path: 'accept',
  id: 'accept',
  name: 'accept',
  schema: {
    type: 'boolean',
  },
  texts: {
    'errors.checkbox.required': 'required',
  },
};

test('<CheckboxWidget /> should render', async () => {
  const onChange = vi.fn();

  render(<CheckboxWidget {...defaultProps} onChange={onChange} />);

  await userEvent.click(screen.getByRole('checkbox'));

  expect(onChange).toHaveBeenCalled();
});

test('<CheckboxWidget /> should render', async () => {
  const onChange = vi.fn();

  render(
    <CheckboxWidget
      {...defaultProps}
      onChange={onChange}
      errors={['required']}
    />,
  );

  await userEvent.click(screen.getByRole('checkbox'));
  await userEvent.tab();

  await screen.findByText('required');
});

test('<CheckboxWidget /> should render', async () => {
  render(<CheckboxWidget {...defaultProps} value />);

  expect(screen.getByRole('checkbox')).toHaveAttribute('checked');
});

test('<CheckboxWidget /> should render', async () => {
  render(<CheckboxWidget {...defaultProps} value={false} />);

  expect(screen.getByRole('checkbox')).not.toHaveAttribute('checked');
});

test('<CheckboxWidget /> should render error', async () => {
  render(
    <CheckboxWidget
      {...defaultProps}
      value={false}
      errors={['required']}
      texts={{}}
    />,
  );

  await userEvent.click(screen.getByRole('checkbox'));
  await userEvent.tab();

  await screen.findByRole('alert');
});
