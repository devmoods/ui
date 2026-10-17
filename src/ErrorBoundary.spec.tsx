import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';

import { ErrorBoundary } from './ErrorBoundary';

function Bomb({ explode = true }: { explode?: boolean }) {
  if (explode) {
    throw new Error('Boom');
  }
  return <p>All good</p>;
}

beforeEach(() => {
  // React logs caught errors. Keep the test output clean.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

test.each([
  ['text', 'Something broke', 'Something broke'],
  ['a number', 404, '404'],
  ['an element', <p key="p">Something broke</p>, 'Something broke'],
])('shows a fallback that is %s', (_, fallback, expected) => {
  render(
    <ErrorBoundary fallback={fallback} onError={() => {}}>
      <Bomb />
    </ErrorBoundary>,
  );

  expect(screen.getByText(expected)).toBeInTheDocument();
});

test('shows the default fallback and reports the error', () => {
  const onError = vi.fn();
  render(
    <ErrorBoundary onError={onError}>
      <Bomb />
    </ErrorBoundary>,
  );

  expect(screen.getByText('An error occurred')).toBeInTheDocument();
  expect(onError).toHaveBeenCalledWith(
    expect.objectContaining({ message: 'Boom' }),
    expect.anything(),
  );
});

test('a function fallback can reset the boundary', async () => {
  const onReset = vi.fn();
  function App() {
    const [explode, setExplode] = useState(true);
    return (
      <ErrorBoundary
        onError={() => {}}
        onReset={() => {
          onReset();
          setExplode(false);
        }}
        fallback={({ error, resetErrorBoundary }) => (
          <button type="button" onClick={resetErrorBoundary}>
            Retry after {error.message}
          </button>
        )}
      >
        <Bomb explode={explode} />
      </ErrorBoundary>
    );
  }
  render(<App />);

  await userEvent.click(
    screen.getByRole('button', { name: 'Retry after Boom' }),
  );

  expect(onReset).toHaveBeenCalled();
  expect(screen.getByText('All good')).toBeInTheDocument();
});
