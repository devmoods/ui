import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { forwardRef, lazy, memo, Suspense, useState } from 'react';
import { type MockInstance } from 'vitest';

import {
  ErrorBoundary,
  type ErrorBoundaryFallbackProps,
  useErrorHandler,
} from './ErrorBoundary';
import { useText } from './useText';

function Bomb({ explode = true }: { explode?: boolean }) {
  if (explode) {
    throw new Error('Boom');
  }
  return <p>All good</p>;
}

let consoleError: MockInstance<typeof console.error>;

beforeEach(() => {
  // React logs caught errors. Keep the test output clean.
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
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
  render(<App />);

  await userEvent.click(
    screen.getByRole('button', { name: 'Retry after Boom' }),
  );

  expect(onReset).toHaveBeenCalled();
  expect(screen.getByText('All good')).toBeInTheDocument();
});

test('FallbackComponent can use hooks', async () => {
  function Fallback({ error, resetErrorBoundary }: ErrorBoundaryFallbackProps) {
    const [count, setCount] = useState(0);
    const t = useText();
    return (
      <>
        <p>
          {error.message} {count}
        </p>
        <button type="button" onClick={() => setCount(count + 1)}>
          More
        </button>
        <button type="button" onClick={resetErrorBoundary}>
          {t('close')}
        </button>
      </>
    );
  }
  render(
    <ErrorBoundary onError={() => {}} FallbackComponent={Fallback}>
      <Bomb />
    </ErrorBoundary>,
  );

  await userEvent.click(screen.getByRole('button', { name: 'More' }));

  expect(screen.getByText('Boom 1')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
});

test('FallbackComponent can be made with memo', () => {
  const Fallback = memo(function Fallback({
    error,
  }: ErrorBoundaryFallbackProps) {
    return <p>Memo {error.message}</p>;
  });
  render(
    <ErrorBoundary onError={() => {}} FallbackComponent={Fallback}>
      <Bomb />
    </ErrorBoundary>,
  );

  expect(screen.getByText('Memo Boom')).toBeInTheDocument();
});

test('another FallbackComponent starts with its own state', async () => {
  function First() {
    const [count, setCount] = useState(0);
    return (
      <button type="button" onClick={() => setCount(count + 1)}>
        First {count}
      </button>
    );
  }

  function Second() {
    const [text] = useState('fresh');
    return <p>Second {text}</p>;
  }

  function App() {
    const [second, setSecond] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setSecond(true)}>
          Switch
        </button>
        <ErrorBoundary
          onError={() => {}}
          FallbackComponent={second ? Second : First}
        >
          <Bomb />
        </ErrorBoundary>
      </>
    );
  }
  render(<App />);

  await userEvent.click(screen.getByRole('button', { name: 'First 0' }));
  await userEvent.click(screen.getByRole('button', { name: 'Switch' }));

  expect(screen.getByText('Second fresh')).toBeInTheDocument();
});

test('FallbackComponent keeps its state when the page renders again', async () => {
  function Counter() {
    const [count, setCount] = useState(0);
    return (
      <button type="button" onClick={() => setCount(count + 1)}>
        Count {count}
      </button>
    );
  }

  function App() {
    const [renders, setRenders] = useState(0);
    return (
      <>
        <button type="button" onClick={() => setRenders(renders + 1)}>
          Render again
        </button>
        <ErrorBoundary onError={() => {}} FallbackComponent={Counter}>
          <Bomb />
        </ErrorBoundary>
      </>
    );
  }
  render(<App />);

  await userEvent.click(screen.getByRole('button', { name: 'Count 0' }));
  await userEvent.click(screen.getByRole('button', { name: 'Render again' }));

  expect(screen.getByRole('button', { name: 'Count 1' })).toBeInTheDocument();
});

test('a function fallback can use hooks', async () => {
  function Fallback({ error }: ErrorBoundaryFallbackProps) {
    const [count, setCount] = useState(0);
    return (
      <button type="button" onClick={() => setCount(count + 1)}>
        {error.message} {count}
      </button>
    );
  }
  render(
    <ErrorBoundary onError={() => {}} fallback={Fallback}>
      <Bomb />
    </ErrorBoundary>,
  );

  await userEvent.click(screen.getByRole('button', { name: 'Boom 0' }));

  expect(screen.getByRole('button', { name: 'Boom 1' })).toBeInTheDocument();
});

test('an inline fallback keeps what the user typed when the page renders again', async () => {
  const user = userEvent.setup();
  function App() {
    const [renders, setRenders] = useState(0);
    return (
      <>
        <button type="button" onClick={() => setRenders(renders + 1)}>
          Render again
        </button>
        <ErrorBoundary
          onError={() => {}}
          // oxlint-disable-next-line react/no-unstable-nested-components
          fallback={({ error }) => <input aria-label={error.message} />}
        >
          <Bomb />
        </ErrorBoundary>
      </>
    );
  }
  render(<App />);
  const input = screen.getByLabelText('Boom');
  await user.type(input, 'draft');

  // Without moving focus, like an update from the server.
  act(() => screen.getByRole('button', { name: 'Render again' }).click());

  expect(screen.getByLabelText('Boom')).toBe(input);
  expect(input).toHaveValue('draft');
  expect(input).toHaveFocus();
});

test('FallbackComponent can be made with lazy', async () => {
  const user = userEvent.setup();
  const Fallback = lazy(async () => ({
    default: ({ resetErrorBoundary }: ErrorBoundaryFallbackProps) => (
      <button type="button" onClick={resetErrorBoundary}>
        Try again
      </button>
    ),
  }));
  function App() {
    const [explode, setExplode] = useState(true);
    return (
      <Suspense fallback="Loading">
        <ErrorBoundary
          onError={() => {}}
          onReset={() => setExplode(false)}
          FallbackComponent={Fallback}
        >
          <Bomb explode={explode} />
        </ErrorBoundary>
      </Suspense>
    );
  }
  render(<App />);

  await user.click(await screen.findByRole('button', { name: 'Try again' }));

  expect(screen.getByText('All good')).toBeInTheDocument();
});

test.each([
  [
    'memo',
    memo(({ error }: ErrorBoundaryFallbackProps) => <p>{error.message}</p>),
  ],
  [
    'forwardRef',
    forwardRef<HTMLParagraphElement, ErrorBoundaryFallbackProps>(
      ({ error }, ref) => <p ref={ref}>{error.message}</p>,
    ),
  ],
  [
    'lazy',
    lazy(async () => ({
      default: ({ error }: ErrorBoundaryFallbackProps) => (
        <p>{error.message}</p>
      ),
    })),
  ],
])('fallback can be a component made with %s', async (_, Fallback) => {
  render(
    <Suspense fallback="Loading">
      <ErrorBoundary onError={() => {}} fallback={Fallback}>
        <Bomb />
      </ErrorBoundary>
    </Suspense>,
  );

  expect(await screen.findByText('Boom')).toBeInTheDocument();
});

test('FallbackComponent wins over fallback', () => {
  render(
    <ErrorBoundary
      onError={() => {}}
      fallback="Fallback"
      FallbackComponent={() => <p>Component</p>}
    >
      <Bomb />
    </ErrorBoundary>,
  );

  expect(screen.getByText('Component')).toBeInTheDocument();
  expect(screen.queryByText('Fallback')).not.toBeInTheDocument();
});

test('the error is logged once, by React, not again by default', () => {
  const error = new Error('Boom');
  function Thrower(): never {
    throw error;
  }
  render(
    <ErrorBoundary>
      <Thrower />
    </ErrorBoundary>,
  );

  const callsWithError = consoleError.mock.calls.filter((args) =>
    args.includes(error),
  );

  expect(callsWithError).toHaveLength(1);
});

test('onError can be turned off with null', () => {
  render(
    <ErrorBoundary onError={null as never}>
      <Bomb />
    </ErrorBoundary>,
  );

  expect(screen.getByText('An error occurred')).toBeInTheDocument();
});

test('resets without onReset', async () => {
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

test.each([
  ['an empty string', ''],
  ['zero', 0],
  ['false', false],
  ['null', null],
  ['undefined', undefined],
])('catches %s that is thrown', (_, thrown) => {
  const onError = vi.fn();
  function Thrower(): never {
    throw thrown;
  }
  render(
    <ErrorBoundary onError={onError} fallback="Something broke">
      <Thrower />
    </ErrorBoundary>,
  );

  expect(screen.getByText('Something broke')).toBeInTheDocument();
  expect(onError).toHaveBeenCalledWith(thrown, expect.anything());
});

describe('useErrorHandler', () => {
  test('throws a given error to the boundary', () => {
    function App() {
      useErrorHandler(new Error('Given'));
      return null;
    }
    render(
      <ErrorBoundary onError={() => {}} fallback={({ error }) => error.message}>
        <App />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Given')).toBeInTheDocument();
  });

  test('throws an error set later, like from an event handler', async () => {
    function App() {
      const handleError = useErrorHandler();
      return (
        <button type="button" onClick={() => handleError(new Error('Later'))}>
          Fail
        </button>
      );
    }
    render(
      <ErrorBoundary onError={() => {}} fallback={({ error }) => error.message}>
        <App />
      </ErrorBoundary>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Fail' }));

    expect(screen.getByText('Later')).toBeInTheDocument();
  });

  test.each([
    ['an empty string', ''],
    ['zero', 0],
    ['false', false],
  ])('throws %s to the boundary', async (_, thrown) => {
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
    render(
      <>
        <ErrorBoundary onError={() => {}} fallback={<p>Given broke</p>}>
          <Given />
        </ErrorBoundary>
        <ErrorBoundary onError={() => {}} fallback={<p>Later broke</p>}>
          <Later />
        </ErrorBoundary>
      </>,
    );

    expect(screen.getByText('Given broke')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Fail' }));

    expect(screen.getByText('Later broke')).toBeInTheDocument();
  });

  test('null and undefined are no error', async () => {
    function App() {
      const handleError = useErrorHandler(null as never);
      return (
        <button type="button" onClick={() => handleError(null)}>
          Nothing
        </button>
      );
    }
    render(
      <ErrorBoundary onError={() => {}} fallback="Broke">
        <App />
      </ErrorBoundary>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Nothing' }));

    expect(screen.getByRole('button', { name: 'Nothing' })).toBeInTheDocument();
  });
});
