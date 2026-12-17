import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { StrictMode, Suspense, use, useEffect, useState } from 'react';
import {
  Link,
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useParams,
} from 'react-router';

import {
  createStoryLoader,
  type StoryLoader,
  type StoryModule,
  type StoryModuleLoader,
} from './storyLoader';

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

function TestStoryPage({
  name,
  load,
  loader,
  attemptKey,
}: {
  name: string;
  load: StoryModuleLoader;
  loader: StoryLoader;
  attemptKey: string;
}) {
  const result = use(loader.get(name, load, attemptKey));
  if (!result.ok) {
    return <div role="alert">{`Could not load ${name}`}</div>;
  }
  return <h1>{result.data.title}</h1>;
}

function TestStoryRoute({
  pages,
  loader,
}: {
  pages: Record<string, StoryModuleLoader>;
  loader: StoryLoader;
}) {
  const { name = '' } = useParams();
  const { key: locationKey } = useLocation();
  const load = pages[name];
  if (!load) {
    return <div role="alert">Unknown</div>;
  }
  return (
    <TestStoryPage
      key={name}
      name={name}
      load={load}
      loader={loader}
      attemptKey={locationKey}
    />
  );
}

function TestAppShell({
  pages,
  loader,
  tick,
  onRerender,
}: {
  pages: Record<string, StoryModuleLoader>;
  loader: StoryLoader;
  tick: number;
  onRerender: () => void;
}) {
  const { key: locationKey } = useLocation();
  useEffect(() => {
    loader.pruneFailures(locationKey);
  }, [loader, locationKey]);

  return (
    <>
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
              element={<TestStoryRoute pages={pages} loader={loader} />}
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
  const [loader] = useState(createStoryLoader);
  const [tick, setTick] = useState(0);

  return (
    <StrictMode>
      <MemoryRouter initialEntries={[initialPath]}>
        <TestAppShell
          pages={pages}
          loader={loader}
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

test('a synchronous throw from a story loader is reported as a load failure', async () => {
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
