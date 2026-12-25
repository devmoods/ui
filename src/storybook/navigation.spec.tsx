import {
  act,
  configure,
  getConfig,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { type UserEvent, userEvent } from '@testing-library/user-event';
import { StrictMode, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router';

import { App } from './App';
import { AuthProvider } from './auth';
import {
  DefaultThemeStore,
  GroupByCategoryStore,
  LayoutStore,
  LocaleStore,
} from './store';

import { ToastProvider } from '../Toast';

// These mocks record when a story module is downloaded. A download can
// fail on purpose, like a dropped connection. Each test uses its own module,
// as the module runner keeps a module once it has loaded.
const downloads = vi.hoisted(() => {
  const imports: Record<string, number> = {};
  const failNext = new Set<string>();
  return {
    imports,
    failNext,
    load(name: string) {
      imports[name] = (imports[name] ?? 0) + 1;
      if (failNext.delete(name)) {
        throw new Error('Network error');
      }
      return {
        default: undefined,
        category: undefined,
        controls: undefined,
        storySources: undefined,
        Basic: () => <p>{name} story</p>,
      };
    },
  };
});
vi.mock('../Counter.stories', () => downloads.load('Counter'));
vi.mock('../Rating.stories', () => downloads.load('Rating'));
vi.mock('../Sparkline.stories', () => downloads.load('Sparkline'));
vi.mock('../Skeleton.stories', () => downloads.load('Skeleton'));
vi.mock('../Slider.stories', () => downloads.load('Slider'));
vi.mock('../Stack.stories', () => downloads.load('Stack'));
vi.mock('../Stat.stories', () => downloads.load('Stat'));
vi.mock('../Switch.stories', () => downloads.load('Switch'));
vi.mock('../Table/PaginationControls.stories', () =>
  downloads.load('PaginationControls'),
);
vi.mock('../Text.stories', () => downloads.load('Text'));
vi.mock('../Tooltip.stories', () => downloads.load('Tooltip'));

function renderApp(initialPath: string) {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <StrictMode>
        <DefaultThemeStore.Provider>
          <LocaleStore.Provider>
            <GroupByCategoryStore.Provider>
              <LayoutStore.Provider>
                <ToastProvider>
                  <AuthProvider>
                    <MemoryRouter initialEntries={[initialPath]}>
                      {children}
                    </MemoryRouter>
                  </AuthProvider>
                </ToastProvider>
              </LayoutStore.Provider>
            </GroupByCategoryStore.Provider>
          </LocaleStore.Provider>
        </DefaultThemeStore.Provider>
      </StrictMode>
    );
  }

  return render(<App />, { wrapper: Wrapper });
}

// Runs user-event calls that open another page. A story page that is not
// loaded yet suspends, so the events must be in an awaited `act`, or React
// never shows the page. user-event turns the act environment off while it
// waits between events, and an update in that time (like the Share
// dialog's animation frame) logs "The current testing environment is not
// configured to support act(...)". So user-event does not wrap the events
// here, and the act environment stays on.
async function actUser(run: () => Promise<void>) {
  const { asyncWrapper } = getConfig();
  configure({ asyncWrapper: (callback) => callback() });
  try {
    await act(run);
  } finally {
    configure({ asyncWrapper });
  }
}

// Clicks a link to another page.
function clickAndLoad(user: UserEvent, element: Element) {
  return actUser(() => user.click(element));
}

function isVisibleInContainer(element: Element | null, container: Element) {
  let current = element;

  while (current && current !== container) {
    if (
      current instanceof HTMLElement &&
      (current.hidden ||
        current.style.display === 'none' ||
        current.style.visibility === 'hidden')
    ) {
      return false;
    }
    current = current.parentElement;
  }
  return element !== null;
}

function observeBlankOrLoader(main: HTMLElement) {
  let sawBlankOrLoader = false;
  const observer = new MutationObserver(() => {
    const heading = main.querySelector('h1');
    const hasVisibleHeading = isVisibleInContainer(heading, main);
    const hasLoader =
      main.querySelector('[role="status"][aria-label*="Loading"]') !== null;
    if (!hasVisibleHeading || hasLoader) {
      sawBlankOrLoader = true;
    }
  });
  observer.observe(main, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style', 'hidden', 'class'],
  });
  return {
    sawBlankOrLoader: () => sawBlankOrLoader,
    disconnect: () => observer.disconnect(),
  };
}

// A component page loads its stories file with a dynamic import, which Vite
// transforms the first time. On a busy CI runner that took more than the
// 1 second findBy waits by default, so wait longer for a page, and give
// the tests in this file time for it.
vi.setConfig({ testTimeout: 20_000 });

function findPageHeading(name: string) {
  return screen.findByRole('heading', { level: 1, name }, { timeout: 5000 });
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  window.scrollTo = vi.fn();
  consoleError = vi.spyOn(console, 'error');
});

afterEach(() => {
  try {
    // No act(...) warnings or other errors from React.
    expect(consoleError).not.toHaveBeenCalled();
  } finally {
    vi.restoreAllMocks();
    localStorage.clear();
  }
});

test('navigating between component pages never flashes a blank loading state', async () => {
  const user = userEvent.setup();
  renderApp('/components/Badge');

  expect(await findPageHeading('Badge')).toBeInTheDocument();

  const tracker = observeBlankOrLoader(screen.getByRole('main'));
  try {
    await clickAndLoad(user, screen.getByRole('link', { name: 'Alert' }));

    expect(await findPageHeading('Alert')).toBeInTheDocument();
    expect(tracker.sawBlankOrLoader()).toBe(false);

    // Revisiting a loaded component also switches without blinking.
    await clickAndLoad(user, screen.getByRole('link', { name: 'Badge' }));

    expect(await findPageHeading('Badge')).toBeInTheDocument();
    expect(tracker.sawBlankOrLoader()).toBe(false);
  } finally {
    tracker.disconnect();
  }
});

test('navigating from Home to a component page never flashes a blank loading state', async () => {
  const user = userEvent.setup();
  renderApp('/');

  expect(await findPageHeading('A UI kit for React')).toBeInTheDocument();

  const tracker = observeBlankOrLoader(screen.getByRole('main'));
  try {
    await clickAndLoad(user, screen.getByRole('link', { name: 'Divider' }));

    expect(await findPageHeading('Divider')).toBeInTheDocument();
    expect(tracker.sawBlankOrLoader()).toBe(false);
  } finally {
    tracker.disconnect();
  }
});

test('guides open from the sidebar and lead on to the next one', async () => {
  const user = userEvent.setup();
  renderApp('/');

  expect(await findPageHeading('A UI kit for React')).toBeInTheDocument();

  const sidebar = within(screen.getByRole('complementary'));
  await clickAndLoad(
    user,
    sidebar.getByRole('link', { name: 'Getting started' }),
  );

  expect(await findPageHeading('Getting started')).toBeInTheDocument();

  const main = within(screen.getByRole('main'));

  expect(main.queryByRole('link', { name: /^Previous/ })).toBeNull();

  const tracker = observeBlankOrLoader(screen.getByRole('main'));
  try {
    await clickAndLoad(
      user,
      main.getByRole('link', { name: 'Next: Building layouts' }),
    );

    expect(await findPageHeading('Building layouts')).toBeInTheDocument();
    expect(tracker.sawBlankOrLoader()).toBe(false);
  } finally {
    tracker.disconnect();
  }

  expect(
    sidebar.getByRole('link', { name: 'Building layouts' }),
  ).toHaveAttribute('aria-current', 'page');
  expect(
    main.getByRole('link', { name: 'Previous: Getting started' }),
  ).toHaveAttribute('href', '/guides/getting-started');
});

test('unknown component routes show an error alert with a link back to Home', async () => {
  const user = userEvent.setup();
  renderApp('/components/DoesNotExist');

  expect(screen.getByRole('alert')).toHaveTextContent('Unknown component');

  await clickAndLoad(user, screen.getByRole('link', { name: 'Back to Home' }));

  expect(await findPageHeading('A UI kit for React')).toBeInTheDocument();
});

test('in-story URL changes after a direct visit keep story state and do not scroll to top again', async () => {
  const user = userEvent.setup();
  renderApp('/components/MobileNavigationStack');

  expect(await findPageHeading('MobileNavigationStack')).toBeInTheDocument();

  const scrollTo = vi.mocked(window.scrollTo);
  scrollTo.mockClear();

  const swipeBackSwitch = screen.getByRole('switch', {
    name: 'Enable profile swipe-back',
  });

  expect(swipeBackSwitch).not.toBeChecked();

  await user.click(swipeBackSwitch);

  expect(swipeBackSwitch).toBeChecked();

  await user.click(screen.getByRole('link', { name: 'Edit profile' }));

  expect(
    await screen.findByRole('textbox', { name: 'Display name' }),
  ).toBeInTheDocument();
  expect(swipeBackSwitch).toBeChecked();
  expect(scrollTo).not.toHaveBeenCalled();
});

function sidebarLink(name: string) {
  return screen.getByRole('link', { name });
}

// The early download waits until the pointer or focus stays on a link.
// These tests set the time themselves with fake timers. Two things wait
// with a timer and hang when the timers do not move by themselves: the
// pause user-event makes between events (`delay: null` turns it off), and
// the `setTimeout` Testing Library's asyncWrapper waits for after each
// user-event call (it only moves Jest's fake timers).
async function withFakeTimers(
  run: (user: UserEvent) => Promise<void>,
): Promise<void> {
  const { asyncWrapper } = getConfig();
  configure({ asyncWrapper: (callback) => callback() });
  // Only timeouts: the preload waits with one, and animation frames stay
  // real, like in the other tests.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    await run(userEvent.setup({ delay: null }));
  } finally {
    vi.useRealTimers();
    configure({ asyncWrapper });
  }
}

test('a story starts to download when the pointer stays on its link', async () => {
  renderApp('/');

  expect(await findPageHeading('A UI kit for React')).toBeInTheDocument();

  await withFakeTimers(async (user) => {
    // Moving over the list downloads nothing on the way.
    await act(() => user.hover(sidebarLink('Skeleton')));
    act(() => {
      vi.advanceTimersByTime(50);
    });
    await act(() => user.hover(sidebarLink('Slider')));
    act(() => {
      vi.advanceTimersByTime(50);
    });
    await act(() => user.hover(sidebarLink('Stack')));
    act(() => {
      vi.advanceTimersByTime(100);
    });
  });

  await waitFor(() => expect(downloads.imports.Stack).toBe(1));

  expect(downloads.imports.Skeleton).toBeUndefined();
  expect(downloads.imports.Slider).toBeUndefined();
});

test('a story starts to download when focus stays on its link', async () => {
  renderApp('/');

  expect(await findPageHeading('A UI kit for React')).toBeInTheDocument();

  await withFakeTimers(async (user) => {
    act(() => sidebarLink('Stat').focus());
    // Tabbing through the list downloads nothing on the way.
    await act(() => user.tab());

    expect(sidebarLink('Switch')).toHaveFocus();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    await act(() => user.tab());

    expect(sidebarLink('PaginationControls')).toHaveFocus();

    act(() => {
      vi.advanceTimersByTime(300);
    });
  });

  await waitFor(() => expect(downloads.imports.PaginationControls).toBe(1));

  expect(downloads.imports.Stat).toBeUndefined();
  expect(downloads.imports.Switch).toBeUndefined();
});

test('a story starts to download at once when its link is pressed', async () => {
  renderApp('/');

  expect(await findPageHeading('A UI kit for React')).toBeInTheDocument();
  expect(downloads.imports.Counter).toBeUndefined();

  // No time passes while the button is down. The waiting timeout from the
  // pointer coming to the link is dropped with the fake timers, so only
  // the press can start the download.
  await withFakeTimers(async (user) => {
    await act(() =>
      user.pointer({ keys: '[MouseLeft>]', target: sidebarLink('Counter') }),
    );
  });
  await waitFor(() => expect(downloads.imports.Counter).toBe(1));

  await clickAndLoad(userEvent.setup(), sidebarLink('Counter'));

  expect(await findPageHeading('Counter')).toBeInTheDocument();
  expect(screen.getByText('Counter story')).toBeInTheDocument();
  expect(downloads.imports.Counter).toBe(1);
});

test('a finger on a link does not download its story before the tap', async () => {
  renderApp('/');

  expect(await findPageHeading('A UI kit for React')).toBeInTheDocument();

  // A finger down may start a scroll, so nothing loads, also after a while.
  await withFakeTimers(async (user) => {
    await act(() =>
      user.pointer({ keys: '[TouchA>]', target: sidebarLink('Tooltip') }),
    );
    act(() => {
      vi.advanceTimersByTime(1000);
    });
  });
  // Real time, in act: the app is still on the page.
  await act(() => new Promise((resolve) => setTimeout(resolve, 200)));

  expect(downloads.imports.Tooltip).toBeUndefined();

  // The tap's click loads and opens the story.
  const user = userEvent.setup();
  await actUser(() =>
    user.pointer({ keys: '[TouchA]', target: sidebarLink('Tooltip') }),
  );

  expect(await findPageHeading('Tooltip')).toBeInTheDocument();
  expect(screen.getByText('Tooltip story')).toBeInTheDocument();
});

test('a story does not download when the sidebar is gone before the wait ends', async () => {
  const { unmount } = renderApp('/');

  expect(await findPageHeading('A UI kit for React')).toBeInTheDocument();

  await withFakeTimers(async (user) => {
    await act(() => user.hover(sidebarLink('Text')));
    unmount();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
  });

  // A download would have started by now. The wait can only make a broken
  // version pass on a very slow machine, never make this one fail.
  await new Promise((resolve) => setTimeout(resolve, 200));

  expect(downloads.imports.Text).toBeUndefined();
});

test('keyboard users can open a story they tabbed to', async () => {
  const user = userEvent.setup();
  renderApp('/');

  expect(await findPageHeading('A UI kit for React')).toBeInTheDocument();

  // Filter first, so tabbing does not pass other stories on the way.
  await user.type(screen.getByPlaceholderText('Filter'), 'Rating');
  for (
    let i = 0;
    i < 5 && document.activeElement?.textContent !== 'Rating';
    i++
  ) {
    await user.tab();
  }

  expect(sidebarLink('Rating')).toHaveFocus();

  await waitFor(() => expect(downloads.imports.Rating).toBe(1));

  await actUser(() => user.keyboard('{Enter}'));

  expect(await findPageHeading('Rating')).toBeInTheDocument();
  expect(screen.getByText('Rating story')).toBeInTheDocument();
});

test('a failed early download is tried again when the story opens', async () => {
  const user = userEvent.setup();
  renderApp('/');

  expect(await findPageHeading('A UI kit for React')).toBeInTheDocument();

  downloads.failNext.add('Sparkline');

  // The failure is caught: an unhandled rejection fails the test run.
  await user.hover(screen.getByRole('link', { name: 'Sparkline' }));
  await waitFor(() => expect(downloads.imports.Sparkline).toBe(1));

  await clickAndLoad(user, screen.getByRole('link', { name: 'Sparkline' }));

  expect(await findPageHeading('Sparkline')).toBeInTheDocument();
  expect(screen.getByText('Sparkline story')).toBeInTheDocument();
  expect(downloads.imports.Sparkline).toBe(2);
});
