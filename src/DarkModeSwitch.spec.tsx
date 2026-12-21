import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

import { DarkModeSwitch } from './DarkModeSwitch';
import { createTheme, ThemeProvider } from './theme';

// The choice is saved, so each test starts in light mode.
beforeEach(() => {
  localStorage.clear();
});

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

test('<DarkModeSwitch /> takes the props of its button', async () => {
  const user = userEvent.setup();
  const ref = createRef<HTMLButtonElement>();
  const onClick = vi.fn();
  render(
    <ThemeProvider theme={createTheme({})} allowDarkMode>
      <DarkModeSwitch
        ref={ref}
        className="custom"
        style={{ marginLeft: 8 }}
        data-testid="switch"
        aria-label="Night mode"
        onClick={onClick}
      />
    </ThemeProvider>,
  );

  const button = screen.getByRole('button', { name: 'Night mode' });

  expect(ref.current).toBe(button);
  expect(button).toHaveClass('custom');
  expect(button.className.split(' ').length).toBeGreaterThan(1);
  expect(button).toHaveStyle({ marginLeft: '8px' });
  expect(button).toHaveAttribute('data-testid', 'switch');

  await user.click(button);

  expect(onClick).toHaveBeenCalledTimes(1);
  expect(button).toHaveAttribute('aria-pressed', 'true');
});

test('<DarkModeSwitch /> does not switch when onClick prevents the default', async () => {
  const user = userEvent.setup();
  render(
    <ThemeProvider theme={createTheme({})} allowDarkMode>
      <DarkModeSwitch onClick={(event) => event.preventDefault()} />
    </ThemeProvider>,
  );

  const button = screen.getByRole('button', { name: 'Dark mode' });
  await user.click(button);

  expect(button).toHaveAttribute('aria-pressed', 'false');
});
