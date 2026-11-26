import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { FormConfigProvider } from '../../index.js';
import { PasswordWidget, type PasswordWidgetProps } from '../PasswordWidget';

const defaultProps: PasswordWidgetProps = {
  id: 'password',
  name: 'password',
  path: 'password',
  onChange: () => {},
  errors: [],
  value: '',
  schema: {
    type: 'string',
    title: 'Password',
  },
};

test('<PasswordWidget />', async () => {
  const { container } = render(<PasswordWidget {...defaultProps} />);

  const input = container.querySelector('input') as HTMLInputElement;
  expect(input.type).toEqual('password');

  const button = screen.getByRole('button', { name: 'Show password' });
  expect(button).toHaveAttribute('aria-pressed', 'false');

  await userEvent.click(button);
  expect(input.type).toEqual('text');
  expect(button).toHaveAttribute('aria-pressed', 'true');
});

test('<PasswordWidget /> with other texts', () => {
  render(
    <FormConfigProvider texts={{ 'password.show': 'Vis passordet' }}>
      <PasswordWidget {...defaultProps} />
    </FormConfigProvider>,
  );
  expect(
    screen.getByRole('button', { name: 'Vis passordet' }),
  ).toBeInTheDocument();
});
