import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { AccountSettings, AppearanceSettings } from './App';
import { AuthProvider } from './auth';
import { GroupByCategoryStore } from './store';

import { ToastProvider } from '../Toast';

function renderSettings() {
  render(
    <ToastProvider>
      <GroupByCategoryStore.Provider>
        <AppearanceSettings />
      </GroupByCategoryStore.Provider>
    </ToastProvider>,
  );
}

test('the language select on the profile tab has languages to choose from', () => {
  render(
    <ToastProvider>
      <AuthProvider>
        <AccountSettings />
      </AuthProvider>
    </ToastProvider>,
  );

  expect(
    screen.getByRole('combobox', { name: 'Preferred language' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('option', { name: 'Norsk bokmål' }),
  ).toBeInTheDocument();
});

test('the language is only asked for on the profile tab', () => {
  renderSettings();

  expect(
    screen.queryByRole('combobox', { name: 'Preferred language' }),
  ).not.toBeInTheDocument();
});

test('saving shows that the changes were saved', async () => {
  const user = userEvent.setup();
  renderSettings();
  await user.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByText('Changes saved')).toBeInTheDocument();
});
