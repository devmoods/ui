import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { StrictMode, Suspense, useState } from 'react';
import {
  Link,
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useParams,
} from 'react-router';

import {
  type StoryLoader,
  type StoryModule,
  type StoryModuleLoader,
} from './storyLoader';
import {
  StoryRouteView,
  useStoryNavigation,
  useStoryPending,
} from './storyRoute';

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function TestStoryRoute({
  pages,
  loader,
  suspend,
}: {
  pages: Record<string, StoryModuleLoader>;
  loader: StoryLoader;
  suspend: boolean;
}) {
  const { name = '' } = useParams();
  const { key: locationKey } = useLocation();
  const load = pages[name];
  if (!load) {
    return <div role="alert">Unknown</div>;
  }
  return (
    <StoryRouteView
      key={name}
      load={load}
      loader={loader}
      attemptKey={locationKey}
      suspend={suspend}
      fallback={<div role="status">Loading…</div>}
      render={(result) =>
        result.ok ? (
          <h1>{result.data.title}</h1>
        ) : (
          <div role="alert">{`Could not load ${name}`}</div>
        )
      }
    />
  );
}

function PendingBar({ loader }: { loader: StoryLoader }) {
  const isPending = useStoryPending(loader);
  return isPending ? <div role="progressbar" aria-label="Loading…" /> : null;
}

function TestAppShell({
  pages,
  tick,
  onRerender,
}: {
  pages: Record<string, StoryModuleLoader>;
  tick: number;
  onRerender: () => void;
}) {
  const { loader, suspend } = useStoryNavigation();

  return (
    <>
      <PendingBar loader={loader} />
      <nav>
        <Link to="/">Home</Link>
        {Object.keys(pages).map((name) => (
          <Link key={name} to={`/components/${name}`}>
            {name}
          </Link>
        ))}
      </nav>
      <button type="button" onClick={onRerender}>
        Rerender {tick}
      </button>
      <main>
        <Suspense fallback={<div role="status">Loading…</div>}>
          <Routes>
            <Route path="/" element={<h1>Home</h1>} />
            <Route
              path="/components/:name"
              element={
                <TestStoryRoute
                  pages={pages}
                  loader={loader}
                  suspend={suspend}
                />
              }
            />
          </Routes>
        </Suspense>
      </main>
    </>
  );
}

function TestApp({
  pages,
  initialPath,
}: {
  pages: Record<string, StoryModuleLoader>;
  initialPath: string;
}) {
  const [tick, setTick] = useState(0);

  return (
    <StrictMode>
      <MemoryRouter initialEntries={[initialPath]}>
        <TestAppShell
          pages={pages}
          tick={tick}
          onRerender={() => setTick((n) => n + 1)}
        />
      </MemoryRouter>
    </StrictMode>
  );
}

test('initial direct load shows fallback until resolved, then renders the story', async () => {
  const alpha = createDeferred<StoryModule>();
  const loadAlpha = vi.fn(() => alpha.promise);

  await act(async () => {
    render(
      <TestApp pages={{ Alpha: loadAlpha }} initialPath="/components/Alpha" />,
    );
  });

  expect(screen.getByRole('status')).toHaveTextContent('Loading…');
  expect(loadAlpha).toHaveBeenCalledTimes(1);

  await act(async () => {
    alpha.resolve({ title: 'Alpha Page' });
  });

  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(
    screen.getByRole('heading', { level: 1, name: 'Alpha Page' }),
  ).toBeInTheDocument();
});

test('navigating to an uncached page keeps the previous page visible until the next page resolves', async () => {
  const user = userEvent.setup();
  const alpha = createDeferred<StoryModule>();
  const beta = createDeferred<StoryModule>();
  const loadAlpha = vi.fn(() => alpha.promise);
  const loadBeta = vi.fn(() => beta.promise);

  await act(async () => {
    render(
      <TestApp
        pages={{ Alpha: loadAlpha, Beta: loadBeta }}
        initialPath="/components/Alpha"
      />,
    );
  });
  await act(async () => {
    alpha.resolve({ title: 'Alpha Page' });
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Alpha Page' }),
  ).toBeInTheDocument();

  // Start navigating to Beta while Beta is still pending.
  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Beta' }));
  });

  // Previous page stays on screen; no fallback loader is shown.
  expect(
    screen.getByRole('heading', { level: 1, name: 'Alpha Page' }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(loadBeta).toHaveBeenCalledTimes(1);

  await act(async () => {
    beta.resolve({ title: 'Beta Page' });
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Beta Page' }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();

  // Revisiting Alpha reuses the cached promise without calling loadAlpha again.
  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Alpha' }));
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Alpha Page' }),
  ).toBeInTheDocument();
  expect(loadAlpha).toHaveBeenCalledTimes(1);
});

test('replacing a loader function after success loads the updated story (Fast Refresh)', async () => {
  const user = userEvent.setup();
  const loadV1 = vi.fn(async () => ({ title: 'Badge v1' }));
  const loadV2 = vi.fn(async () => ({ title: 'Badge v2' }));

  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(<TestApp pages={{ Badge: loadV1 }} initialPath="/" />);
  });

  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Badge' }));
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Badge v1' }),
  ).toBeInTheDocument();
  expect(loadV1).toHaveBeenCalledTimes(1);

  // Navigate away, then replace the loader as Vite Fast Refresh does while keeping App state.
  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Home' }));
  });
  await act(async () => {
    view.rerender(<TestApp pages={{ Badge: loadV2 }} initialPath="/" />);
  });

  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Badge' }));
  });

  expect(loadV2).toHaveBeenCalledTimes(1);
  expect(
    screen.getByRole('heading', { level: 1, name: 'Badge v2' }),
  ).toBeInTheDocument();
});

test('replacing a loader while the first request is pending keeps the new result intact when the old one settles late', async () => {
  const user = userEvent.setup();
  const v1 = createDeferred<StoryModule>();
  const v2 = createDeferred<StoryModule>();
  const loadV1 = vi.fn(() => v1.promise);
  const loadV2 = vi.fn(() => v2.promise);

  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(<TestApp pages={{ Badge: loadV1 }} initialPath="/" />);
  });

  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Badge' }));
  });

  expect(loadV1).toHaveBeenCalledTimes(1);
  expect(
    screen.getByRole('heading', { level: 1, name: 'Home' }),
  ).toBeInTheDocument();

  // Replace the loader while v1 is still pending.
  await act(async () => {
    view.rerender(<TestApp pages={{ Badge: loadV2 }} initialPath="/" />);
  });

  expect(loadV2).toHaveBeenCalledTimes(1);

  await act(async () => {
    v2.resolve({ title: 'Badge v2' });
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Badge v2' }),
  ).toBeInTheDocument();

  // A late resolution from the replaced loader must not overwrite v2.
  await act(async () => {
    v1.resolve({ title: 'Badge v1 stale' });
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Badge v2' }),
  ).toBeInTheDocument();

  // Navigating away and back still serves v2 without refetching.
  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Home' }));
  });
  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Badge' }));
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Badge v2' }),
  ).toBeInTheDocument();
  expect(loadV2).toHaveBeenCalledTimes(1);

  // A late rejection from another replaced pending loader also leaves the new one intact.
  const v3 = createDeferred<StoryModule>();
  const v4 = createDeferred<StoryModule>();
  const loadV3 = vi.fn(() => v3.promise);
  const loadV4 = vi.fn(() => v4.promise);

  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Home' }));
  });
  await act(async () => {
    view.rerender(<TestApp pages={{ Badge: loadV3 }} initialPath="/" />);
  });
  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Badge' }));
  });
  await act(async () => {
    view.rerender(<TestApp pages={{ Badge: loadV4 }} initialPath="/" />);
  });
  await act(async () => {
    v4.resolve({ title: 'Badge v4' });
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Badge v4' }),
  ).toBeInTheDocument();

  await act(async () => {
    v3.reject(new Error('Stale loader failed'));
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Badge v4' }),
  ).toBeInTheDocument();
});

test('rapid navigation skips an earlier slow page and keeps the latest destination', async () => {
  const user = userEvent.setup();
  const slow = createDeferred<StoryModule>();
  const fast = createDeferred<StoryModule>();
  const loadSlow = vi.fn(() => slow.promise);
  const loadFast = vi.fn(() => fast.promise);

  await act(async () => {
    render(
      <TestApp pages={{ Slow: loadSlow, Fast: loadFast }} initialPath="/" />,
    );
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Home' }),
  ).toBeInTheDocument();

  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Slow' }));
  });
  // Clicking Slow again while in-flight deduplicates the load.
  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Slow' }));
  });

  expect(loadSlow).toHaveBeenCalledTimes(1);
  expect(
    screen.getByRole('heading', { level: 1, name: 'Home' }),
  ).toBeInTheDocument();

  // Change mind and click Fast before Slow resolves.
  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Fast' }));
  });
  await act(async () => {
    fast.resolve({ title: 'Fast Page' });
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Fast Page' }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();

  // When Slow resolves later, it must not overwrite Fast, and it is cached for later visits.
  await act(async () => {
    slow.resolve({ title: 'Slow Page' });
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Fast Page' }),
  ).toBeInTheDocument();

  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Slow' }));
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Slow Page' }),
  ).toBeInTheDocument();
  expect(loadSlow).toHaveBeenCalledTimes(1);
});

test('a failed load stays stable across re-renders and retries after navigating away and back', async () => {
  const user = userEvent.setup();
  let attempt = 0;
  const firstAttempt = createDeferred<StoryModule>();
  const secondAttempt = createDeferred<StoryModule>();
  const loadFlaky = vi.fn(() => {
    attempt += 1;
    return attempt === 1 ? firstAttempt.promise : secondAttempt.promise;
  });

  await act(async () => {
    render(<TestApp pages={{ Flaky: loadFlaky }} initialPath="/" />);
  });

  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Flaky' }));
  });

  // Home stays visible while the first attempt is pending.
  expect(
    screen.getByRole('heading', { level: 1, name: 'Home' }),
  ).toBeInTheDocument();

  await act(async () => {
    firstAttempt.reject(new Error('Network error'));
  });

  expect(screen.getByRole('alert')).toHaveTextContent('Could not load Flaky');
  expect(loadFlaky).toHaveBeenCalledTimes(1);

  // Unrelated re-renders while on the failed page do not retry in a loop.
  await act(async () => {
    await user.click(screen.getByRole('button', { name: /Rerender/ }));
  });

  expect(screen.getByRole('alert')).toHaveTextContent('Could not load Flaky');
  expect(loadFlaky).toHaveBeenCalledTimes(1);

  // Navigating away and back starts a fresh retry.
  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Home' }));
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Home' }),
  ).toBeInTheDocument();

  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Flaky' }));
  });

  expect(loadFlaky).toHaveBeenCalledTimes(2);
  expect(
    screen.getByRole('heading', { level: 1, name: 'Home' }),
  ).toBeInTheDocument();

  await act(async () => {
    secondAttempt.resolve({ title: 'Recovered Flaky' });
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Recovered Flaky' }),
  ).toBeInTheDocument();
});

test('an abandoned failing load does not poison a later visit', async () => {
  const user = userEvent.setup();
  const firstAttempt = createDeferred<StoryModule>();
  const secondAttempt = createDeferred<StoryModule>();
  let attempt = 0;
  const loadFlaky = vi.fn(() => {
    attempt += 1;
    return attempt === 1 ? firstAttempt.promise : secondAttempt.promise;
  });
  const loadOk = vi.fn(async () => ({ title: 'Ok Page' }));

  await act(async () => {
    render(
      <TestApp pages={{ Flaky: loadFlaky, Ok: loadOk }} initialPath="/" />,
    );
  });

  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Flaky' }));
  });
  // Navigate to Ok before Flaky rejects.
  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Ok' }));
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Ok Page' }),
  ).toBeInTheDocument();

  // First Flaky attempt rejects in the background.
  await act(async () => {
    firstAttempt.reject(new Error('Transient failure'));
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Ok Page' }),
  ).toBeInTheDocument();

  // Navigating to Flaky now starts a fresh load and succeeds.
  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Flaky' }));
  });

  expect(loadFlaky).toHaveBeenCalledTimes(2);

  await act(async () => {
    secondAttempt.resolve({ title: 'Flaky Now Works' });
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Flaky Now Works' }),
  ).toBeInTheDocument();
});

test('a direct visit that fails or throws synchronously stays stable across re-renders', async () => {
  const user = userEvent.setup();
  const loadSyncFail = vi.fn(() => {
    throw new Error('Sync failure');
  });

  await act(async () => {
    render(
      <TestApp
        pages={{ Broken: loadSyncFail }}
        initialPath="/components/Broken"
      />,
    );
  });

  expect(screen.getByRole('alert')).toHaveTextContent('Could not load Broken');
  expect(loadSyncFail).toHaveBeenCalledTimes(1);

  await act(async () => {
    await user.click(screen.getByRole('button', { name: /Rerender/ }));
  });

  expect(screen.getByRole('alert')).toHaveTextContent('Could not load Broken');
  expect(loadSyncFail).toHaveBeenCalledTimes(1);
});

test('a synchronous throw during navigation is reported as a load failure and retries after leaving', async () => {
  const user = userEvent.setup();
  let shouldThrow = true;
  const loadBroken = vi.fn(() => {
    if (shouldThrow) {
      throw new Error('Sync failure');
    }
    return Promise.resolve({ title: 'Fixed Page' });
  });

  await act(async () => {
    render(<TestApp pages={{ Broken: loadBroken }} initialPath="/" />);
  });

  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Broken' }));
  });

  expect(screen.getByRole('alert')).toHaveTextContent('Could not load Broken');
  expect(loadBroken).toHaveBeenCalledTimes(1);

  // Re-rendering stays on the error without throwing again.
  await act(async () => {
    await user.click(screen.getByRole('button', { name: /Rerender/ }));
  });

  expect(loadBroken).toHaveBeenCalledTimes(1);

  // Navigating away and back retries.
  shouldThrow = false;
  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Home' }));
  });
  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Broken' }));
  });

  expect(
    screen.getByRole('heading', { level: 1, name: 'Fixed Page' }),
  ).toBeInTheDocument();
});

test('shows a delayed pending indicator only when a route transition takes longer than usual', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  try {
    const slow = createDeferred<StoryModule>();
    const fast = createDeferred<StoryModule>();
    const flaky = createDeferred<StoryModule>();
    const loadSlow = vi.fn(() => slow.promise);
    const loadFast = vi.fn(() => fast.promise);
    const loadFlaky = vi.fn(() => flaky.promise);

    await act(async () => {
      render(
        <TestApp
          pages={{ Slow: loadSlow, Fast: loadFast, Flaky: loadFlaky }}
          initialPath="/"
        />,
      );
    });

    // Fast transition finishes before the 300ms delay: no indicator appears.
    await act(async () => {
      await user.click(screen.getByRole('link', { name: 'Fast' }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });

    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    await act(async () => {
      fast.resolve({ title: 'Fast Page' });
    });

    expect(
      screen.getByRole('heading', { level: 1, name: 'Fast Page' }),
    ).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    // Slow transition shows the indicator after 300ms while keeping Fast visible.
    await act(async () => {
      await user.click(screen.getByRole('link', { name: 'Slow' }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });

    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Fast Page' }),
    ).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Fast Page' }),
    ).toBeInTheDocument();

    // Abandoning the slow transition for Home clears the indicator immediately.
    await act(async () => {
      await user.click(screen.getByRole('link', { name: 'Home' }));
    });

    expect(
      screen.getByRole('heading', { level: 1, name: 'Home' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    // A slow failing transition also clears the indicator once it rejects.
    await act(async () => {
      await user.click(screen.getByRole('link', { name: 'Flaky' }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350);
    });

    expect(screen.getByRole('progressbar')).toBeInTheDocument();

    await act(async () => {
      flaky.reject(new Error('Timeout'));
    });

    expect(screen.getByRole('alert')).toHaveTextContent('Could not load Flaky');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    // Resolving the abandoned slow load later does not bring the indicator back.
    await act(async () => {
      slow.resolve({ title: 'Slow Page' });
    });

    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

test('direct initial load does not show the transition progress bar, and leaving then returning tracks the in-flight load', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  try {
    const slow = createDeferred<StoryModule>();
    const loadSlow = vi.fn(() => slow.promise);

    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(
        <TestApp pages={{ Slow: loadSlow }} initialPath="/components/Slow" />,
      );
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    // Navigate to Home, then navigate back to the still-in-flight Slow load.
    await act(async () => {
      await user.click(screen.getByRole('link', { name: 'Home' }));
    });
    await act(async () => {
      await user.click(screen.getByRole('link', { name: 'Slow' }));
    });

    expect(loadSlow).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(350);
    });

    expect(screen.getByRole('progressbar')).toBeInTheDocument();

    // Unmounting while a pending timer is active cleans up cleanly.
    const slow2 = createDeferred<StoryModule>();
    const loadSlow2 = vi.fn(() => slow2.promise);
    view.unmount();
    await act(async () => {
      view = render(<TestApp pages={{ Slow2: loadSlow2 }} initialPath="/" />);
    });
    await act(async () => {
      await user.click(screen.getByRole('link', { name: 'Slow2' }));
    });
    view.unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
  } finally {
    vi.useRealTimers();
  }
});
