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
        <Link to="/forms">Forms</Link>
      </>
    );
  },
}));

test('the dev app router provides context to react-router consumers', async () => {
  window.history.replaceState(null, '', '/');
  try {
    render(<Root />);
    expect(await screen.findByTestId('location')).toHaveTextContent('/');
    await userEvent.click(screen.getByRole('link', { name: 'Forms' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/forms');
  } finally {
    window.history.replaceState(null, '', '/');
  }
});
