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

test('the fields tell the browser what to fill in', async () => {
  render(
    <AuthProvider>
      <LoginForm />
    </AuthProvider>,
  );

  const email = await screen.findByLabelText('Email');

  expect(email).toHaveAttribute('type', 'email');
  expect(email).toHaveAttribute('autocomplete', 'email');
  expect(screen.getByLabelText('Password')).toHaveAttribute(
    'autocomplete',
    'current-password',
  );
  expect(screen.getByRole('button', { name: 'Sign in' })).toHaveAttribute(
    'type',
    'submit',
  );
});

test('the form says which email and password work in the demo', async () => {
  render(
    <AuthProvider>
      <LoginForm />
    </AuthProvider>,
  );

  expect(
    await screen.findByRole('heading', { name: 'Sign in' }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/any email and a password with at least 4/),
  ).toBeInTheDocument();
});

test('the browser stops a sign in with empty fields', async () => {
  const user = userEvent.setup();
  render(
    <AuthProvider>
      <LoginForm />
    </AuthProvider>,
  );

  const email = await screen.findByLabelText('Email');
  const password = screen.getByLabelText('Password');

  expect(email).toBeRequired();
  expect(password).toBeRequired();
  expect(password).toHaveAttribute('minlength', '4');

  await user.click(screen.getByRole('button', { name: 'Sign in' }));

  expect(email).toBeInvalid();
  expect(screen.queryByText('Could not sign in')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
});
