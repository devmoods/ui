import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';

import { ErrorBoundary, useErrorHandler } from './ErrorBoundary';

function Bomb({ explode = true }: { explode?: boolean }) {
  if (explode) {
    throw new Error('Boom');
  }
  return <p>All good</p>;
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  // React logs caught errors. Keep the test output clean.
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});

test('shows default or custom fallbacks and reports or logs errors', () => {
  const fallbacks = [
    ['text', 'Something broke', 'Something broke'],
    ['a number', 404, '404'],
    ['an element', <p key="p">Something broke</p>, 'Something broke'],
  ] as const;

  for (const [label, fallback, expected] of fallbacks) {
    const { unmount } = render(
      <ErrorBoundary fallback={fallback} onError={() => {}}>
        <Bomb />
      </ErrorBoundary>,
    );
    expect(screen.getByText(expected), label).toBeInTheDocument();
    unmount();
  }

  // Default fallback and custom onError handler.
  const onError = vi.fn();
  const withHandler = render(
    <ErrorBoundary onError={onError}>
      <Bomb />
    </ErrorBoundary>,
  );
  expect(screen.getByText('An error occurred')).toBeInTheDocument();
  expect(onError).toHaveBeenCalledWith(
    expect.objectContaining({ message: 'Boom' }),
    expect.anything(),
  );
  withHandler.unmount();

  // Logs to console by default when onError is omitted.
  const defaultLog = render(
    <ErrorBoundary>
      <Bomb />
    </ErrorBoundary>,
  );
  expect(consoleError).toHaveBeenCalledWith(
    expect.objectContaining({ message: 'Boom' }),
    expect.anything(),
  );
  defaultLog.unmount();

  // onError can be turned off with null.
  render(
    <ErrorBoundary onError={null as never}>
      <Bomb />
    </ErrorBoundary>,
  );
  expect(screen.getByText('An error occurred')).toBeInTheDocument();
});

test('a function fallback resets the boundary with and without onReset', async () => {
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
        // A render function that ErrorBoundary calls, not a component.
        // oxlint-disable-next-line react/no-unstable-nested-components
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
  const first = render(<App />);

  await userEvent.click(
    screen.getByRole('button', { name: 'Retry after Boom' }),
  );
  expect(onReset).toHaveBeenCalled();
  expect(screen.getByText('All good')).toBeInTheDocument();
  first.unmount();

  // Also resets when onReset is not provided.
  let explode = true;
  function MaybeBomb() {
    return <Bomb explode={explode} />;
  }
  render(
    <ErrorBoundary
      onError={() => {}}
      fallback={({ resetErrorBoundary }) => (
        <button type="button" onClick={resetErrorBoundary}>
          Retry
        </button>
      )}
    >
      <MaybeBomb />
    </ErrorBoundary>,
  );

  explode = false;
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(screen.getByText('All good')).toBeInTheDocument();
});

test('catches falsy thrown values', () => {
  const falsyValues = [
    ['an empty string', ''],
    ['zero', 0],
    ['false', false],
    ['null', null],
    ['undefined', undefined],
  ] as const;

  for (const [label, thrown] of falsyValues) {
    const onError = vi.fn();
    function Thrower(): never {
      throw thrown;
    }
    const { unmount } = render(
      <ErrorBoundary onError={onError} fallback="Something broke">
        <Thrower />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Something broke'), label).toBeInTheDocument();
    expect(onError, label).toHaveBeenCalledWith(thrown, expect.anything());
    unmount();
  }
});

describe('useErrorHandler', () => {
  test('throws given and event-handler errors, and ignores null/undefined', async () => {
    function Given() {
      useErrorHandler(new Error('Given'));
      return null;
    }
    const first = render(
      <ErrorBoundary onError={() => {}} fallback={({ error }) => error.message}>
        <Given />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Given')).toBeInTheDocument();
    first.unmount();

    function Later() {
      const handleError = useErrorHandler();
      return (
        <button type="button" onClick={() => handleError(new Error('Later'))}>
          Fail
        </button>
      );
    }
    const second = render(
      <ErrorBoundary onError={() => {}} fallback={({ error }) => error.message}>
        <Later />
      </ErrorBoundary>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Fail' }));
    expect(screen.getByText('Later')).toBeInTheDocument();
    second.unmount();

    function Ignored() {
      const handleError = useErrorHandler(null as never);
      return (
        <button type="button" onClick={() => handleError(null)}>
          Nothing
        </button>
      );
    }
    render(
      <ErrorBoundary onError={() => {}} fallback="Broke">
        <Ignored />
      </ErrorBoundary>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Nothing' }));
    expect(screen.getByRole('button', { name: 'Nothing' })).toBeInTheDocument();
  });

  test('throws falsy non-nullish values to the boundary', async () => {
    const falsyValues = [
      ['an empty string', ''],
      ['zero', 0],
      ['false', false],
    ] as const;

    for (const [label, thrown] of falsyValues) {
      function Given() {
        useErrorHandler(thrown as never);
        return <p>All good</p>;
      }
      function Later() {
        const handleError = useErrorHandler();
        return (
          <button type="button" onClick={() => handleError(thrown as never)}>
            Fail
          </button>
        );
      }
      const { unmount } = render(
        <>
          <ErrorBoundary onError={() => {}} fallback={<p>Given broke</p>}>
            <Given />
          </ErrorBoundary>
          <ErrorBoundary onError={() => {}} fallback={<p>Later broke</p>}>
            <Later />
          </ErrorBoundary>
        </>,
      );
      expect(screen.getByText('Given broke'), label).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Fail' }));
      expect(screen.getByText('Later broke'), label).toBeInTheDocument();
      unmount();
    }
  });
});
