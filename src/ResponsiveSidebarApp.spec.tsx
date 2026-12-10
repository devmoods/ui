import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import {
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
  ResponsiveSidebarAppSidebarHeading,
  ResponsiveSidebarAppSidebarMenuItem,
  ResponsiveSidebarAppSidebarSection,
  useResponsiveSidebarAppLayoutGlobalSidebar,
} from './ResponsiveSidebarApp';
import { ThemeProvider } from './theme';

const originalMatchMedia = window.matchMedia;
let screenWidth = 1000;
let mediaListeners: Set<() => void>;

// A matchMedia that answers min-width queries for `screenWidth`.
function mockScreenWidth(width: number) {
  screenWidth = width;
  mediaListeners = new Set();
  window.matchMedia = vi.fn((query: string) => {
    const minWidth = Number(/min-width: (\d+)px/.exec(query)?.[1] ?? Infinity);
    return {
      matches: screenWidth >= minWidth,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: (_: string, listener: () => void) =>
        mediaListeners.add(listener),
      removeEventListener: (_: string, listener: () => void) =>
        mediaListeners.delete(listener),
      dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList;
  });
}

function resizeScreen(width: number) {
  screenWidth = width;
  act(() => mediaListeners.forEach((listener) => listener()));
}

afterEach(() => {
  window.matchMedia = originalMatchMedia;
  document.body.style.overflow = '';
});

function App({ children }: { children?: ReactNode }) {
  return (
    <ThemeProvider injectCssCustomProperties={false}>
      <Layout>{children}</Layout>
    </ThemeProvider>
  );
}

function Layout({ children }: { children?: ReactNode }) {
  return (
    <ResponsiveSidebarAppLayout
      header={
        <ResponsiveSidebarAppHeader logo="Logo">
          Search
        </ResponsiveSidebarAppHeader>
      }
      sidebar={
        <nav>
          <ResponsiveSidebarAppSidebarMenuItem href="#home">
            Home
          </ResponsiveSidebarAppSidebarMenuItem>
        </nav>
      }
      maxWidth="900px"
      headerHeight="80px"
      className="app"
      style={{ color: 'red' }}
    >
      {children ?? 'Content'}
    </ResponsiveSidebarAppLayout>
  );
}

function getSidebar() {
  return (
    screen.queryByRole('dialog', { name: 'Menu' }) ??
    screen.getByRole('complementary', { hidden: true })
  );
}

function getMenuButtons() {
  return screen.queryAllByRole('button', { name: 'Menu', hidden: true });
}

async function openMobileMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(getMenuButtons()[0]);
}

describe('on desktop', () => {
  beforeEach(() => mockScreenWidth(1300));

  test('renders header, sidebar, content, and supports string, numeric, and responsive sizing', () => {
    const first = render(<App />);
    const root = first.container.querySelector('.app') as HTMLElement;

    expect(screen.getByText('Logo')).toBeInTheDocument();
    expect(screen.getByText('Search')).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('Content');
    expect(root.style.color).toBe('red');
    expect(root.style.getPropertyValue('--max-width')).toBe('900px');
    expect(root.style.getPropertyValue('--header-height')).toBe('80px');
    expect(getSidebar()).toHaveAttribute('data-open', 'true');
    expect(getSidebar()).not.toHaveAttribute('inert');
    expect(getMenuButtons()).toHaveLength(0);
    first.unmount();

    // Numeric maxWidth and headerHeight become pixels.
    const second = render(
      <ThemeProvider injectCssCustomProperties={false}>
        <ResponsiveSidebarAppLayout
          header={<header>Header</header>}
          sidebar={<nav>Nav</nav>}
          maxWidth={900}
          headerHeight={80}
          className="app"
        >
          Content
        </ResponsiveSidebarAppLayout>
      </ThemeProvider>,
    );
    const numRoot = second.container.querySelector('.app') as HTMLElement;
    expect(numRoot.style.getPropertyValue('--max-width')).toBe('900px');
    expect(numRoot.style.getPropertyValue('--header-height')).toBe('80px');
    second.unmount();

    // Responsive headerHeight array produces breakpoint CSS.
    const third = render(
      <ResponsiveSidebarAppLayout
        header={<header>Header</header>}
        sidebar={<nav>Nav</nav>}
        headerHeight={[260, '120px', '120px']}
        className="app"
      >
        Content
      </ResponsiveSidebarAppLayout>,
    );
    const respRoot = third.container.querySelector('.app') as HTMLElement;
    expect(respRoot.style.getPropertyValue('--header-height')).toBe(
      'var(--dmk-bp-0, 260px) var(--dmk-bp-1, 120px) var(--dmk-bp-2, 120px)',
    );
  });

  test('keeps sidebar open on menu item click and closes when resized to phone', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <ThemeProvider injectCssCustomProperties={false}>
        <ResponsiveSidebarAppLayout
          header={null}
          sidebar={
            <ResponsiveSidebarAppSidebarMenuItem href="#a" onClick={onClick}>
              A
            </ResponsiveSidebarAppSidebarMenuItem>
          }
        >
          Content
        </ResponsiveSidebarAppLayout>
      </ThemeProvider>,
    );

    await user.click(screen.getByRole('link', { name: 'A' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(getSidebar()).toHaveAttribute('data-open', 'true');

    resizeScreen(400);
    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(getSidebar()).toHaveAttribute('inert');
  });
});

describe('on a phone', () => {
  beforeEach(() => mockScreenWidth(400));

  test('starts closed, opens from header button with focus and scroll lock, and closes on Escape', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(getSidebar()).toHaveAttribute('inert');
    expect(document.body.style.overflow).toBe('');

    const opener = getMenuButtons()[0];
    expect(opener).toHaveAttribute('aria-expanded', 'false');

    await user.click(opener);
    expect(opener).toHaveAttribute('aria-expanded', 'true');
    expect(getSidebar()).toHaveAttribute('data-open', 'true');
    expect(getSidebar()).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');
    expect(getMenuButtons()).toHaveLength(2);
    // The page behind the menu is out of reach.
    expect(screen.getByRole('main', { hidden: true })).toHaveAttribute('inert');
    expect(opener.closest('[inert]')).not.toBeNull();

    await user.keyboard('{Enter}');
    expect(getSidebar()).toHaveAttribute('data-open', 'true');

    await user.keyboard('{Escape}');
    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(opener).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
    expect(screen.getByRole('main')).not.toHaveAttribute('inert');
    expect(opener.closest('[inert]')).toBeNull();
  });

  test('stays open when Escape is prevented by a document popup or an inner control', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await openMobileMenu(user);
    expect(getSidebar()).toHaveAttribute('role', 'dialog');
    expect(getSidebar()).toHaveAttribute('aria-modal', 'true');

    // A popup opened after the drawer registers its bubble listener on document.
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
      }
    };
    document.addEventListener('keydown', onEscape);
    try {
      await user.keyboard('{Escape}');
      expect(getSidebar()).toHaveAttribute('data-open', 'true');
    } finally {
      document.removeEventListener('keydown', onEscape);
    }

    // Like a SearchInput or popover in the sidebar that uses the Escape.
    getSidebar().addEventListener('keydown', (e) => e.preventDefault());
    await user.keyboard('{Escape}');
    expect(getSidebar()).toHaveAttribute('data-open', 'true');
    unmount();
  });

  test('closes via sidebar button, overlay, menu item (unless prevented), opens on desktop resize, unlocks on unmount, and works without ThemeProvider', async () => {
    const user = userEvent.setup();
    const first = render(<App />);

    // Close via button inside sidebar.
    await openMobileMenu(user);
    await user.click(getMenuButtons()[1]);
    expect(getSidebar()).toHaveAttribute('data-open', 'false');

    // Close via overlay click.
    await openMobileMenu(user);
    const overlay = getSidebar().previousElementSibling as HTMLElement;
    expect(first.container.contains(overlay)).toBe(true);
    await user.click(overlay);
    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    // Kept in the page, so it can fade out with the menu.
    expect(overlay).toHaveAttribute('data-open', 'false');

    // Close via menu item click.
    await openMobileMenu(user);
    await user.click(screen.getByRole('link', { name: 'Home' }));
    expect(getSidebar()).toHaveAttribute('data-open', 'false');

    // Unmount with menu open unlocks page scroll.
    await openMobileMenu(user);
    expect(document.body.style.overflow).toBe('hidden');
    first.unmount();
    expect(document.body.style.overflow).toBe('');

    // Prevented menu item click keeps the menu open.
    const second = render(
      <ThemeProvider injectCssCustomProperties={false}>
        <ResponsiveSidebarAppLayout
          header={
            <ResponsiveSidebarAppHeader logo="Logo">
              {null}
            </ResponsiveSidebarAppHeader>
          }
          sidebar={
            <ResponsiveSidebarAppSidebarMenuItem
              as="button"
              type="button"
              onClick={(e) => e.preventDefault()}
            >
              Stay
            </ResponsiveSidebarAppSidebarMenuItem>
          }
        >
          Content
        </ResponsiveSidebarAppLayout>
      </ThemeProvider>,
    );
    await openMobileMenu(user);
    await user.click(screen.getByRole('button', { name: 'Stay' }));
    expect(getSidebar()).toHaveAttribute('data-open', 'true');
    second.unmount();

    // Works without a ThemeProvider (JS agrees with styles.css: phone).
    const third = render(<Layout />);
    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(getMenuButtons()).toHaveLength(2);
    await openMobileMenu(user);
    expect(getSidebar()).toHaveAttribute('data-open', 'true');
    third.unmount();

    // Resizing to desktop opens the sidebar and removes menu buttons.
    render(<App />);
    resizeScreen(1300);
    expect(getSidebar()).toHaveAttribute('data-open', 'true');
    expect(getMenuButtons()).toHaveLength(0);
  });
});

test('server rendering leaves layout to CSS and hydrates cleanly on phone and desktop', async () => {
  mockScreenWidth(400);
  const ssrContainer = document.createElement('div');
  ssrContainer.innerHTML = renderToString(<App />);
  const sidebar = ssrContainer.querySelector('aside')!;

  // Without a menu state the CSS shows the sidebar on large screens only.
  // Both menu buttons are there, and the CSS hides them on large screens.
  expect(sidebar).not.toHaveAttribute('data-open');
  expect(sidebar).not.toHaveAttribute('inert');
  expect(
    ssrContainer.querySelectorAll('button[data-open="false"]'),
  ).toHaveLength(2);
  expect(
    ssrContainer
      .querySelector<HTMLElement>('.app')!
      .style.getPropertyValue('--dmk-sidebar-mobile-if-true'),
  ).toBe(
    'var(--dmk-bp-0, var(--dmk-invalid)) var(--dmk-bp-1,) var(--dmk-bp-2,)',
  );

  // Hydrates on a phone with the menu closed.
  document.body.appendChild(ssrContainer);
  const onRecoverableError = vi.fn();
  let phoneRoot: ReturnType<typeof hydrateRoot>;
  await act(async () => {
    phoneRoot = hydrateRoot(ssrContainer, <App />, { onRecoverableError });
  });
  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(getSidebar()).toHaveAttribute('data-open', 'false');
  expect(getSidebar()).toHaveAttribute('inert');
  expect(document.body.style.overflow).toBe('');
  expect(document.activeElement).toBe(document.body);
  act(() => phoneRoot.unmount());
  ssrContainer.remove();

  // Hydrates on desktop with the sidebar open.
  mockScreenWidth(1300);
  const desktopContainer = document.createElement('div');
  desktopContainer.innerHTML = renderToString(<App />);
  document.body.appendChild(desktopContainer);
  let desktopRoot: ReturnType<typeof hydrateRoot>;
  onTestFinished(() => {
    act(() => desktopRoot?.unmount());
    desktopContainer.remove();
  });
  await act(async () => {
    desktopRoot = hydrateRoot(desktopContainer, <App />);
  });
  expect(getSidebar()).toHaveAttribute('data-open', 'true');
  expect(getSidebar()).not.toHaveAttribute('inert');
  expect(getMenuButtons()).toHaveLength(0);
});

test('useResponsiveSidebarAppLayoutGlobalSidebar toggles on phone, stays open on desktop, and throws outside layout', async () => {
  const user = userEvent.setup();
  mockScreenWidth(400);
  function Toggle() {
    const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
    return (
      <button type="button" onClick={menu.toggle}>
        Toggle
      </button>
    );
  }
  const phone = render(
    <App>
      <Toggle />
    </App>,
  );
  await user.click(screen.getByRole('button', { name: 'Toggle' }));
  expect(getSidebar()).toHaveAttribute('data-open', 'true');
  phone.unmount();

  mockScreenWidth(1300);
  function Close() {
    const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
    return (
      <button type="button" onClick={menu.disable}>
        {menu.value ? 'Close' : 'Closed'}
      </button>
    );
  }
  const desktop = render(
    <App>
      <Close />
    </App>,
  );
  await user.click(screen.getByRole('button', { name: 'Close' }));
  // There is no menu button on desktop to open it again.
  expect(getSidebar()).toHaveAttribute('data-open', 'true');
  expect(getSidebar()).not.toHaveAttribute('inert');
  // Content reads the state the sidebar shows.
  expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  desktop.unmount();

  const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  function Broken() {
    useResponsiveSidebarAppLayoutGlobalSidebar();
    return null;
  }
  try {
    expect(() => render(<Broken />)).toThrow('MenuOpenContext not available');
  } finally {
    errorSpy.mockRestore();
  }
});

test('ResponsiveSidebarAppSidebarHeading and ResponsiveSidebarAppSidebarSection render and toggle', async () => {
  const user = userEvent.setup();
  const first = render(
    <>
      <ResponsiveSidebarAppSidebarHeading className="mine">
        Settings
      </ResponsiveSidebarAppSidebarHeading>
      <ResponsiveSidebarAppSidebarSection title="Account" className="section">
        <a href="#profile">Profile</a>
      </ResponsiveSidebarAppSidebarSection>
    </>,
  );

  expect(
    screen.getByRole('heading', { level: 3, name: 'Settings' }),
  ).toHaveClass('mine');

  const button = screen.getByRole('button', { name: 'Account' });
  expect(button).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('region', { name: 'Account' })).toHaveTextContent(
    'Profile',
  );
  expect(button).toHaveAttribute(
    'aria-controls',
    screen.getByRole('region').id,
  );

  await user.click(button);
  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
  first.unmount();

  // defaultOpen={false} starts closed and opens on click.
  render(
    <ResponsiveSidebarAppSidebarSection title="Account" defaultOpen={false}>
      <a href="#profile">Profile</a>
    </ResponsiveSidebarAppSidebarSection>,
  );
  expect(screen.queryByText('Profile')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Account' }));
  expect(screen.getByText('Profile')).toBeInTheDocument();
});
