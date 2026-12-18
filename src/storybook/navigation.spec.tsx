import {
  act,
  configure,
  getConfig,
  render,
  screen,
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

// Clicks a link to another page. A story page that is not loaded yet
// suspends, so the click must be in an awaited `act`, or React never shows
// the page. user-event turns the act environment off while it waits
// between events, and an update in that time (like the Share dialog's
// animation frame) logs "The current testing environment is not configured
// to support act(...)". So user-event does not wrap the click here, and the
// act environment stays on.
async function clickAndLoad(user: UserEvent, element: Element) {
  const { asyncWrapper } = getConfig();
  configure({ asyncWrapper: (callback) => callback() });
  try {
    await act(() => user.click(element));
  } finally {
    configure({ asyncWrapper });
  }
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

test('a story starts to download when the pointer comes to its link', async () => {
  const user = userEvent.setup();
  renderApp('/');
  expect(await findPageHeading('A UI kit for React')).toBeInTheDocument();
  expect(downloads.imports.Counter).toBeUndefined();

  await user.hover(screen.getByRole('link', { name: 'Counter' }));
  await vi.waitFor(() => expect(downloads.imports.Counter).toBe(1));

  await clickAndLoad(user, screen.getByRole('link', { name: 'Counter' }));
  expect(await findPageHeading('Counter')).toBeInTheDocument();
  expect(screen.getByText('Counter story')).toBeInTheDocument();
  expect(downloads.imports.Counter).toBe(1);
});

test('a story starts to download when its link gets focus', async () => {
  const user = userEvent.setup();
  renderApp('/');
  expect(await findPageHeading('A UI kit for React')).toBeInTheDocument();
  expect(downloads.imports.Rating).toBeUndefined();

  await user.tab();
  while (document.activeElement?.textContent !== 'Rating') {
    await user.tab();
  }
  await vi.waitFor(() => expect(downloads.imports.Rating).toBe(1));

  await act(() => user.keyboard('{Enter}'));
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
  await vi.waitFor(() => expect(downloads.imports.Sparkline).toBe(1));

  await clickAndLoad(user, screen.getByRole('link', { name: 'Sparkline' }));
  expect(await findPageHeading('Sparkline')).toBeInTheDocument();
  expect(screen.getByText('Sparkline story')).toBeInTheDocument();
  expect(downloads.imports.Sparkline).toBe(2);
});
