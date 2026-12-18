import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';

import { type StoryModule, type StoryModuleLoader } from './storyLoader';
import { StoryRouteView, useStoryNavigation } from './storyRoute';

function DirectEntryApp({ load }: { load: StoryModuleLoader }) {
  const { loader, suspend } = useStoryNavigation();
  const { key: locationKey } = useLocation();

  return (
    <Suspense fallback={<div role="status">Loading…</div>}>
      <Routes>
        <Route
          path="/components/Alpha"
          element={
            <StoryRouteView
              load={load}
              loader={loader}
              attemptKey={locationKey}
              suspend={suspend}
              fallback={<div role="status">Loading…</div>}
              render={(result) =>
                result.ok ? (
                  <h1>{result.data.title}</h1>
                ) : (
                  <div role="alert">Could not load Alpha</div>
                )
              }
            />
          }
        />
      </Routes>
    </Suspense>
  );
}

test('initial direct load renders immediately when resolved without Suspense fallback throttling', async () => {
  // Keep MessageChannel / setImmediate real so React commits normally while
  // React's ~300ms Suspense fallback throttle timer stays on the fake clock.
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'],
  });
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  const flushRender = () =>
    new Promise<void>((resolve) => setImmediate(resolve));

  try {
    let resolveAlpha!: (value: StoryModule) => void;
    const alphaPromise = new Promise<StoryModule>((resolve) => {
      resolveAlpha = resolve;
    });
    const loadAlpha = vi.fn(() => alphaPromise);

    root.render(
      <StrictMode>
        <MemoryRouter initialEntries={['/components/Alpha']}>
          <DirectEntryApp load={loadAlpha} />
        </MemoryRouter>
      </StrictMode>,
    );
    await flushRender();
    await flushRender();

    expect(container.querySelector('[role="status"]')).toHaveTextContent(
      'Loading…',
    );
    expect(loadAlpha).toHaveBeenCalledTimes(1);

    // Resolve quickly without advancing React's ~300ms fallback throttle timer.
    resolveAlpha({ title: 'Alpha Fast Page' });
    await flushRender();
    await flushRender();

    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(container.querySelector('h1')).toHaveTextContent('Alpha Fast Page');
  } finally {
    root.unmount();
    container.remove();
    vi.useRealTimers();
  }
});
