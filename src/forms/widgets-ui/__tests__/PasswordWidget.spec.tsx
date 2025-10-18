import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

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

  await userEvent.click(screen.getByRole('button'));
  expect(input.type).toEqual('text');
});
