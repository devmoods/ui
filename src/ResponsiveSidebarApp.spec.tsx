import { act, fireEvent, render, screen } from '@testing-library/react';
import { type ReactNode } from 'react';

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
    </ThemeProvider>
  );
}

function getSidebar() {
  return screen.getByRole('complementary', { hidden: true });
}

function getMenuButtons() {
  // The hamburger buttons have no accessible name.
  return screen
    .queryAllByRole('button', { hidden: true })
    .filter((button) => button.hasAttribute('data-open'));
}

function openMobileMenu() {
  fireEvent.click(getMenuButtons()[0]);
}

describe('on desktop', () => {
  beforeEach(() => mockScreenWidth(1300));

  test('<ResponsiveSidebarAppLayout /> shows the header, sidebar and content', () => {
    const { container } = render(<App />);
    const root = container.querySelector('.app') as HTMLElement;

    expect(screen.getByText('Logo')).toBeInTheDocument();
    expect(screen.getByText('Search')).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('Content');
    expect(root.style.color).toBe('red');
    expect(root.style.getPropertyValue('--max-width')).toBe('900px');
    expect(root.style.getPropertyValue('--header-height')).toBe('80px');
  });

  test('<ResponsiveSidebarAppLayout /> reads numbers as pixels', () => {
    const { container } = render(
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
    const root = container.querySelector('.app') as HTMLElement;

    expect(root.style.getPropertyValue('--max-width')).toBe('900px');
    expect(root.style.getPropertyValue('--header-height')).toBe('80px');
  });

  test('<ResponsiveSidebarAppLayout /> keeps the sidebar open and has no menu button', () => {
    render(<App />);

    expect(getSidebar()).toHaveAttribute('data-open', 'true');
    expect(getSidebar()).not.toHaveAttribute('inert');
    expect(getMenuButtons()).toHaveLength(0);
  });

  test('<ResponsiveSidebarAppSidebarMenuItem /> keeps the sidebar open on click', () => {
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

    fireEvent.click(screen.getByRole('link', { name: 'A' }));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(getSidebar()).toHaveAttribute('data-open', 'true');
  });

  test('<ResponsiveSidebarAppLayout /> closes the menu when the screen gets small', () => {
    render(<App />);

    resizeScreen(400);

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(getSidebar()).toHaveAttribute('inert');
  });
});

describe('on a phone', () => {
  beforeEach(() => mockScreenWidth(400));

  test('<ResponsiveSidebarAppLayout /> starts with the menu closed', () => {
    render(<App />);

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(getSidebar()).toHaveAttribute('inert');
    expect(document.body.style.overflow).toBe('');
  });

  test('<ResponsiveSidebarAppLayout /> opens the menu from the header button', () => {
    render(<App />);
    const opener = getMenuButtons()[0];
    opener.focus();

    fireEvent.click(opener);

    expect(getSidebar()).toHaveAttribute('data-open', 'true');
    expect(getSidebar()).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');
    expect(getMenuButtons()).toHaveLength(2);
  });

  test('<ResponsiveSidebarAppLayout /> closes the menu on Escape and gives focus back', () => {
    render(<App />);
    const opener = getMenuButtons()[0];
    opener.focus();
    fireEvent.click(opener);

    fireEvent.keyDown(document, { key: 'Enter' });
    expect(getSidebar()).toHaveAttribute('data-open', 'true');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(opener).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
  });

  test('<ResponsiveSidebarAppLayout /> closes the menu from the button in the sidebar', () => {
    render(<App />);
    openMobileMenu();

    fireEvent.click(getMenuButtons()[1]);

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
  });

  test('<ResponsiveSidebarAppLayout /> closes the menu when the overlay is clicked', () => {
    const { container } = render(<App />);
    openMobileMenu();
    const overlay = getSidebar().previousElementSibling as HTMLElement;
    expect(container.contains(overlay)).toBe(true);

    fireEvent.click(overlay);

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
  });

  test('<ResponsiveSidebarAppSidebarMenuItem /> closes the menu on click', () => {
    render(<App />);
    openMobileMenu();

    fireEvent.click(screen.getByRole('link', { name: 'Home' }));

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
  });

  test('<ResponsiveSidebarAppSidebarMenuItem /> keeps the menu open when the click is prevented', () => {
    render(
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
    openMobileMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));

    expect(getSidebar()).toHaveAttribute('data-open', 'true');
  });

  test('<ResponsiveSidebarAppLayout /> opens the menu when the screen gets big', () => {
    render(<App />);

    resizeScreen(1300);

    expect(getSidebar()).toHaveAttribute('data-open', 'true');
    expect(getMenuButtons()).toHaveLength(0);
  });

  test('<ResponsiveSidebarAppLayout /> unlocks the page when it unmounts with the menu open', () => {
    const { unmount } = render(<App />);
    openMobileMenu();

    unmount();

    expect(document.body.style.overflow).toBe('');
  });
});

test('useResponsiveSidebarAppLayoutGlobalSidebar() lets content open and close the menu', () => {
  mockScreenWidth(400);
  function Toggle() {
    const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
    return (
      <button type="button" onClick={menu.toggle}>
        Toggle
      </button>
    );
  }
  render(
    <App>
      <Toggle />
    </App>,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Toggle' }));

  expect(getSidebar()).toHaveAttribute('data-open', 'true');
});

test('useResponsiveSidebarAppLayoutGlobalSidebar() throws outside the layout', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  function Broken() {
    useResponsiveSidebarAppLayoutGlobalSidebar();
    return null;
  }

  expect(() => render(<Broken />)).toThrow('MenuOpenContext not available');
  vi.restoreAllMocks();
});

test('<ResponsiveSidebarAppSidebarHeading /> renders a heading', () => {
  render(
    <ResponsiveSidebarAppSidebarHeading className="mine">
      Settings
    </ResponsiveSidebarAppSidebarHeading>,
  );

  expect(
    screen.getByRole('heading', { level: 3, name: 'Settings' }),
  ).toHaveClass('mine');
});

test('<ResponsiveSidebarAppSidebarSection /> opens and closes its content', () => {
  render(
    <ResponsiveSidebarAppSidebarSection title="Account" className="section">
      <a href="#profile">Profile</a>
    </ResponsiveSidebarAppSidebarSection>,
  );
  const button = screen.getByRole('button', { name: 'Account' });

  expect(button).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('region', { name: 'Account' })).toHaveTextContent(
    'Profile',
  );
  expect(button).toHaveAttribute(
    'aria-controls',
    screen.getByRole('region').id,
  );

  fireEvent.click(button);

  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
});

test('<ResponsiveSidebarAppSidebarSection defaultOpen={false} /> starts closed', () => {
  render(
    <ResponsiveSidebarAppSidebarSection title="Account" defaultOpen={false}>
      <a href="#profile">Profile</a>
    </ResponsiveSidebarAppSidebarSection>,
  );

  expect(screen.queryByText('Profile')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Account' }));

  expect(screen.getByText('Profile')).toBeInTheDocument();
});
