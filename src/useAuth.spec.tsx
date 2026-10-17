import { act, render, screen, waitFor } from '@testing-library/react';

import { createAuth } from './useAuth';

interface User {
  name: string;
}

function setup({ waitForRefresh = false } = {}) {
  let resolveRefresh!: (user: User | null) => void;
  const auth = createAuth({
    refreshUser: () =>
      new Promise<User | null>((resolve) => {
        resolveRefresh = resolve;
      }),
    logout: async () => {},
    loginMethods: {
      password: async (name: string) => ({ name }),
    },
    waitForRefresh,
  });

  let context!: ReturnType<typeof auth.useAuth>;
  function CurrentUser() {
    context = auth.useAuth();
    return (
      <output>
        {context.isPending ? 'pending' : 'ready'}:
        {context.currentUser?.name ?? 'nobody'}
      </output>
    );
  }

  render(
    <auth.AuthProvider>
      <CurrentUser />
    </auth.AuthProvider>,
  );

  return {
    resolveRefresh: (user: User | null) =>
      act(async () => resolveRefresh(user)),
    getContext: () => context,
  };
}

test('the refreshed user is logged in', async () => {
  const { resolveRefresh } = setup();
  expect(screen.getByRole('status')).toHaveTextContent('pending:nobody');

  await resolveRefresh({ name: 'Kari' });

  expect(screen.getByRole('status')).toHaveTextContent('ready:Kari');
});

test('a slow refresh does not log out a user who just logged in', async () => {
  const { resolveRefresh, getContext } = setup();

  await act(async () => {
    await getContext().login.password('Ola');
  });
  expect(screen.getByRole('status')).toHaveTextContent('Ola');

  // The refresh started before the login, and finds no session.
  await resolveRefresh(null);

  expect(screen.getByRole('status')).toHaveTextContent('ready:Ola');
});

test('a slow refresh does not log in a user who just logged out', async () => {
  const { resolveRefresh, getContext } = setup();

  await act(async () => {
    await getContext().logout();
  });
  await resolveRefresh({ name: 'Kari' });

  expect(screen.getByRole('status')).toHaveTextContent('ready:nobody');
});

test('waitForRefresh shows a spinner until the refresh is done', async () => {
  const { resolveRefresh } = setup({ waitForRefresh: true });
  expect(screen.queryByRole('status')).toBeNull();

  await resolveRefresh(null);

  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('ready:nobody'),
  );
});
