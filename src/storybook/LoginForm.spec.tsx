import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { LoginForm } from './App';
import { AuthProvider } from './auth';

test('the password toggle has a name and can be reached with Tab', async () => {
  const user = userEvent.setup();
  render(
    <AuthProvider>
      <LoginForm />
    </AuthProvider>,
  );

  const password = await screen.findByLabelText('Password');
  await user.click(password);
  await user.tab();

  const toggle = screen.getByRole('button', { name: 'Show password' });
  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute('aria-pressed', 'false');
  expect(password).toHaveAttribute('type', 'password');

  await user.keyboard('{Enter}');
  expect(toggle).toHaveAttribute('aria-pressed', 'true');
  expect(password).toHaveAttribute('type', 'text');
});
