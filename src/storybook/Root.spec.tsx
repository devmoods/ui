import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Link, useLocation } from 'react-router';

import { Root } from './Root';

vi.mock('./App', () => ({
  App: function RouterConsumer() {
    const location = useLocation();
    return (
      <>
        <output data-testid="location">{location.pathname}</output>
        <Link to="/settings">Settings</Link>
      </>
    );
  },
}));

test('the dev app router provides context to react-router consumers', async () => {
  window.history.replaceState(null, '', '/');
  try {
    render(<Root />);

    expect(await screen.findByTestId('location')).toHaveTextContent('/');

    await userEvent.click(screen.getByRole('link', { name: 'Settings' }));

    expect(screen.getByTestId('location')).toHaveTextContent('/settings');
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

test.each(['/native-app', '/native-app/'])(
  '%s is the app alone, without the storybook around it',
  async (path) => {
    window.history.replaceState(null, '', path);
    try {
      render(<Root />);

      expect(
        // The first one waits for the app to load.
        await screen.findByRole(
          'heading',
          { level: 1, name: /Jobs/ },
          { timeout: 10_000 },
        ),
      ).toBeInTheDocument();
      expect(screen.queryByTestId('location')).not.toBeInTheDocument();
    } finally {
      window.history.replaceState(null, '', '/');
    }
  },
);

test.each(['"toString"', '["github"]', '{"toString":null}'])(
  'a stored theme %s that is not a theme does not break the app',
  async (stored) => {
    window.history.replaceState(null, '', '/');
    localStorage.setItem('theme', stored);
    try {
      render(<Root />);

      expect(await screen.findByTestId('location')).toHaveTextContent('/');
    } finally {
      localStorage.clear();
    }
  },
);
