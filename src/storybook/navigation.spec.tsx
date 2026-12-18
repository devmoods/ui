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
