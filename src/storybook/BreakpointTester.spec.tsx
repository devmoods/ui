import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { BreakpointTester } from './App';

import { createTheme, ThemeProvider } from '../theme';

test('each breakpoint icon has a name that says if it is on', async () => {
  const user = userEvent.setup();
  render(
    <ThemeProvider>
      <BreakpointTester />
    </ThemeProvider>,
  );

  // matchMedia in the tests never matches.
  const icons = screen.getAllByRole('img');

  expect(icons.map((icon) => icon.getAttribute('aria-label'))).toEqual([
    'Phone breakpoint: off',
    'Tablet breakpoint: off',
    'Desktop breakpoint: off',
  ]);

  await user.tab();

  expect(
    screen.getByRole('img', { name: 'Phone breakpoint: off' }),
  ).toHaveFocus();
  expect(await screen.findByRole('tooltip')).toHaveTextContent(
    'Phone breakpoint: off',
  );
});

test('a theme with more breakpoints than icons still names each one', () => {
  render(
    <ThemeProvider
      theme={createTheme({
        breakpoints: [
          '(min-width: 0px)',
          '(min-width: 400px)',
          '(min-width: 800px)',
          '(min-width: 1600px)',
        ],
      })}
    >
      <BreakpointTester />
    </ThemeProvider>,
  );

  expect(
    screen.getByRole('img', { name: 'Number 4 breakpoint: off' }),
  ).toBeInTheDocument();
});
