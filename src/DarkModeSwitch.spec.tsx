import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { DarkModeSwitch } from './DarkModeSwitch';
import { createTheme, ThemeProvider } from './theme';

test('<DarkModeSwitch /> switches between light and dark mode', async () => {
  render(
    <ThemeProvider theme={createTheme({})} allowDarkMode>
      <DarkModeSwitch />
    </ThemeProvider>,
  );
  const button = screen.getByRole('button', { name: 'Dark mode' });
  expect(button).toHaveAttribute('aria-pressed', 'false');

  await userEvent.hover(button);
  expect(await screen.findByRole('tooltip')).toHaveTextContent(
    'Switch to dark mode',
  );

  await userEvent.click(button);
  expect(document.body).toHaveAttribute('data-mode', 'dark');
  expect(button).toHaveAttribute('aria-pressed', 'true');
  expect(await screen.findByText('Switch to light mode')).toBeInTheDocument();

  await userEvent.click(button);
  expect(document.body).toHaveAttribute('data-mode', 'light');
});
