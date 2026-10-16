import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { DefaultThemeStore } from './store';
import { ThemeGallery } from './ThemeGallery';

function CurrentTheme() {
  return <output data-testid="theme">{DefaultThemeStore.useValue()}</output>;
}

test('clicking a theme card selects that theme', async () => {
  render(
    <DefaultThemeStore.Provider>
      <ThemeGallery />
      <CurrentTheme />
    </DefaultThemeStore.Provider>,
  );

  expect(screen.getByRole('button', { name: /Default/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await userEvent.click(screen.getByRole('button', { name: /Synthwave/ }));

  expect(screen.getByTestId('theme')).toHaveTextContent('synthwave');
  expect(screen.getByRole('button', { name: /Synthwave/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(screen.getByRole('button', { name: /Default/ })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
});
