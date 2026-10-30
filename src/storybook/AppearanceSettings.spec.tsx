import { render, screen } from '@testing-library/react';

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
