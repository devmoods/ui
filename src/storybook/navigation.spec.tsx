import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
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

beforeEach(() => {
  window.scrollTo = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

test('navigating between component pages never flashes a blank loading state', async () => {
  const user = userEvent.setup();
  renderApp('/components/Badge');

  expect(
    await screen.findByRole('heading', { level: 1, name: 'Badge' }),
  ).toBeInTheDocument();

  const tracker = observeBlankOrLoader(screen.getByRole('main'));
  try {
    await act(async () => {
      await user.click(screen.getByRole('link', { name: 'Alert' }));
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alert' }),
    ).toBeInTheDocument();
    expect(tracker.sawBlankOrLoader()).toBe(false);

    // Revisiting a loaded component also switches without blinking.
    await act(async () => {
      await user.click(screen.getByRole('link', { name: 'Badge' }));
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Badge' }),
    ).toBeInTheDocument();
    expect(tracker.sawBlankOrLoader()).toBe(false);
  } finally {
    tracker.disconnect();
  }
});

test('navigating from Home to a component page never flashes a blank loading state', async () => {
  const user = userEvent.setup();
  renderApp('/');

  expect(
    await screen.findByRole('heading', {
      level: 1,
      name: 'A UI kit for React',
    }),
  ).toBeInTheDocument();

  const tracker = observeBlankOrLoader(screen.getByRole('main'));
  try {
    await act(async () => {
      await user.click(screen.getByRole('link', { name: 'Divider' }));
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Divider' }),
    ).toBeInTheDocument();
    expect(tracker.sawBlankOrLoader()).toBe(false);
  } finally {
    tracker.disconnect();
  }
});

test('unknown component routes show an error alert with a link back to Home', async () => {
  const user = userEvent.setup();
  renderApp('/components/DoesNotExist');

  expect(screen.getByRole('alert')).toHaveTextContent('Unknown component');

  await act(async () => {
    await user.click(screen.getByRole('link', { name: 'Back to Home' }));
  });
  expect(
    await screen.findByRole('heading', {
      level: 1,
      name: 'A UI kit for React',
    }),
  ).toBeInTheDocument();
});

test('in-story URL changes after a direct visit keep story state and do not scroll to top again', async () => {
  const user = userEvent.setup();
  renderApp('/components/MobileNavigationStack');

  expect(
    await screen.findByRole('heading', {
      level: 1,
      name: 'MobileNavigationStack',
    }),
  ).toBeInTheDocument();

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
