import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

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
  const onChange = vi.fn();

  render(
    <CheckboxWidget
      {...defaultProps}
      onChange={onChange}
      errors={['required']}
      texts={undefined}
    />,
  );

  await userEvent.click(screen.getByRole('checkbox'));
  await userEvent.tab();
});

test('<CheckboxWidget /> should render', async () => {
  const onChange = vi.fn();

  render(<CheckboxWidget {...defaultProps} onChange={onChange} value={null} />);

  await userEvent.click(screen.getByRole('checkbox'));

  expect(onChange).toHaveBeenCalled();
});
