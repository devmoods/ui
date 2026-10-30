import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { AppearanceSettings } from './App';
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

test('the language select has languages to choose from', () => {
  renderSettings();
  expect(
    screen.getByRole('option', { name: 'Norsk bokmål' }),
  ).toBeInTheDocument();
});

test('saving shows that the changes were saved', async () => {
  const user = userEvent.setup();
  renderSettings();
  await user.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByText('Changes saved')).toBeInTheDocument();
});
