import { type EventEmitter } from 'node:events';
import path from 'node:path';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import {
  Activity,
  type ReactNode,
  startTransition,
  Suspense,
  use,
  useEffect,
  useState,
} from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router';
import { compile } from 'sass';
import { onTestFinished } from 'vitest';

import { ConfirmProvider, useConfirm } from './Confirm';
import { Dialog } from './Dialog';
import { Input } from './Input';
import { Modal, useModal } from './Modal';
import { PullToRefresh } from './PullToRefresh';
import {
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
  ResponsiveSidebarAppSidebarHeading,
  ResponsiveSidebarAppSidebarMenuItem,
  ResponsiveSidebarAppSidebarSection,
  useResponsiveSidebarAppLayoutGlobalSidebar,
} from './ResponsiveSidebarApp';
import { mockBack } from './testCloseWatcher';
import { ThemeProvider } from './theme';
import { ToastProvider, useToast } from './Toast';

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

// Focus guards can sit between the menu, overlay and Safari bars.
function getOverlay() {
  return getSidebar().parentElement!.querySelector<HTMLElement>(
    ':scope > div[data-open]',
  )!;
}

function getTopBar() {
  return getSidebar().parentElement!.querySelector<HTMLElement>(
    ':scope > [data-safari-bar="top"]',
  )!;
}

function getMenuButtons() {
  return screen.queryAllByRole('button', { name: 'Menu', hidden: true });
}

// jsdom has no CSS. The overlay is see-through and hidden when closed,
// and fades in when opened. `style` gives its opacity and visibility, from
// whether it is open.
function mockOverlayStyle(
  style: (open: boolean) => { opacity: string; visibility: string },
) {
  const getComputedStyle = window.getComputedStyle.bind(window);
  const spy = vi
    .spyOn(window, 'getComputedStyle')
    .mockImplementation((element) => {
      const computed = getComputedStyle(element);
      // The sidebar has data-open too, but is an <aside>.
      if (element.tagName !== 'DIV' || !element.hasAttribute('data-open')) {
        return computed;
      }
      const values = style(element.getAttribute('data-open') === 'true');
      return new Proxy(computed, {
        get: (target, key) =>
          key === 'opacity' || key === 'visibility'
            ? values[key]
            : Reflect.get(target, key, target),
      });
    });
  onTestFinished(() => spy.mockRestore());
}

// Frames run when the test says so. `run` runs the next one.
function mockFrames() {
  const waiting = new Map<number, FrameRequestCallback>();
  let lastFrame = 0;
  const frameSpy = vi
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation((callback) => {
      waiting.set(++lastFrame, callback);
      return lastFrame;
    });
  const cancelSpy = vi
    .spyOn(window, 'cancelAnimationFrame')
    .mockImplementation((id) => waiting.delete(id));
  onTestFinished(() => {
    frameSpy.mockRestore();
    cancelSpy.mockRestore();
  });
  return {
    get length() {
      return waiting.size;
    },
    run() {
      const [entry] = waiting;
      if (entry) {
        waiting.delete(entry[0]);
        act(() => entry[1](performance.now()));
      }
    },
  };
}

async function openMobileMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(getMenuButtons()[0]);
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

  test('<ResponsiveSidebarAppLayout headerHeight /> takes a height per screen size', () => {
    const { container } = render(
      <ResponsiveSidebarAppLayout
        header={<header>Header</header>}
        sidebar={<nav>Nav</nav>}
        headerHeight={[260, '120px', '120px']}
        className="app"
      >
        Content
      </ResponsiveSidebarAppLayout>,
    );
    const root = container.querySelector('.app') as HTMLElement;

    expect(root.style.getPropertyValue('--header-height')).toBe(
      'var(--dmk-bp-0, 260px) var(--dmk-bp-1, 120px) var(--dmk-bp-2, 120px)',
    );
  });

  test('<ResponsiveSidebarAppLayout /> keeps the sidebar open and has no menu button', () => {
    render(<App />);

    expect(getSidebar()).toHaveAttribute('data-open', 'true');
    expect(getSidebar()).not.toHaveAttribute('inert');
    expect(getMenuButtons()).toHaveLength(0);
  });

  test('<ResponsiveSidebarAppSidebarMenuItem /> keeps the sidebar open on click', async () => {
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

  test('Back cancels a confirmation above a sidebar modal after rotation', async () => {
    const user = userEvent.setup();
    const back = mockBack();

    function Editor() {
      const editor = useModal();
      const confirm = useConfirm();
      return (
        <>
          <button type="button" onClick={editor.open}>
            Edit
          </button>
          <Modal
            title="Profile"
            isOpen={editor.isOpen}
            onDismiss={editor.dismiss}
          >
            <button
              type="button"
              onClick={() => void confirm({ title: 'Discard changes?' })}
            >
              Discard
            </button>
          </Modal>
        </>
      );
    }

    render(
      <ThemeProvider injectCssCustomProperties={false}>
        <ConfirmProvider>
          <ResponsiveSidebarAppLayout
            header={
              <ResponsiveSidebarAppHeader logo="Logo">
                {null}
              </ResponsiveSidebarAppHeader>
            }
            sidebar={<Editor />}
          >
            Content
          </ResponsiveSidebarAppLayout>
        </ConfirmProvider>
      </ThemeProvider>,
    );

    await openMobileMenu(user);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const editor = await screen.findByRole('dialog', { name: 'Profile' });

    await user.click(screen.getByRole('button', { name: 'Discard' }));
    const question = await screen.findByRole('dialog', {
      name: 'Discard changes?',
    });

    resizeScreen(844);

    expect(getMenuButtons()).toHaveLength(0);
    expect(editor).toBeVisible();
    expect(question).toBeVisible();
    expect(back.active.size).toBe(1);

    back.press();

    await waitFor(() => expect(question).not.toBeVisible());

    expect(editor).toBeVisible();

    back.press();

    await waitFor(() => expect(editor).not.toBeVisible());
  });

  test('a late toast gets out of the inert page until its provider leaves', async () => {
    const user = userEvent.setup();
    function Notice() {
      const toast = useToast();
      useEffect(() => {
        toast({
          title: 'Saved',
          duration: Infinity,
          action: { label: 'Undo', onClick: vi.fn() },
        });
      }, [toast]);
      return null;
    }
    const view = render(
      <App>
        <button type="button">Other</button>
      </App>,
    );
    await openMobileMenu(user);
    view.rerender(
      <App>
        <button type="button">Other</button>
        <ToastProvider>
          <Notice />
        </ToastProvider>
      </App>,
    );

    expect((await screen.findByText('Undo')).closest('[inert]')).toBeNull();
    expect(screen.getByText('Other').closest('[inert]')).not.toBeNull();

    view.rerender(
      <App>
        <button type="button">Other</button>
      </App>,
    );

    expect(screen.getByText('Other').closest('[inert]')).not.toBeNull();
  });

  test('a closed Modal beside the layout can be opened from the menu', async () => {
    const user = userEvent.setup();
    render(
      <>
        <App />
        <Modal title="Beside" isOpen={false}>
          Text
        </Modal>
        <button type="button">Other</button>
      </>,
    );
    await openMobileMenu(user);

    expect(screen.getByText('Beside').closest('[inert]')).toBeNull();
    expect(screen.getByText('Other').closest('[inert]')).not.toBeNull();
  });

  test('<ResponsiveSidebarAppLayout /> starts with the menu closed', () => {
    render(<App />);

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(getSidebar()).toHaveAttribute('inert');
    expect(document.body).not.toHaveAttribute('data-dmk-scroll-lock');
  });

  // The CSS has the transitions on `data-slides` only.
  test('<ResponsiveSidebarAppLayout /> does not slide the menu before it has been opened', async () => {
    const user = userEvent.setup();
    render(<App />);
    const panels = [getSidebar(), getOverlay()];

    for (const panel of panels) {
      expect(panel).toHaveAttribute('data-open', 'false');
      expect(panel).not.toHaveAttribute('data-slides');
    }

    await openMobileMenu(user);

    for (const panel of panels) {
      expect(panel).toHaveAttribute('data-open', 'true');
      expect(panel).toHaveAttribute('data-slides');
    }

    await user.keyboard('{Escape}');

    for (const panel of panels) {
      expect(panel).toHaveAttribute('data-open', 'false');
      expect(panel).toHaveAttribute('data-slides');
    }
  });

  test('<ResponsiveSidebarAppLayout /> opens the menu from the header button', async () => {
    const user = userEvent.setup();
    render(<App />);
    const opener = getMenuButtons()[0];

    expect(opener).toHaveAttribute('aria-expanded', 'false');

    await user.click(opener);

    expect(opener).toHaveAttribute('aria-expanded', 'true');
    expect(getSidebar()).toHaveAttribute('data-open', 'true');
    expect(getSidebar()).toHaveFocus();
    expect(document.body).toHaveAttribute('data-dmk-scroll-lock');
    expect(getMenuButtons()).toHaveLength(2);
    // The page behind the menu is out of reach.
    expect(screen.getByRole('main', { hidden: true })).toHaveAttribute('inert');
    expect(opener.closest('[inert]')).not.toBeNull();
  });

  test('<ResponsiveSidebarAppLayout /> closes the menu on Escape and gives focus back', async () => {
    const user = userEvent.setup();
    render(<App />);
    const opener = getMenuButtons()[0];
    await user.click(opener);

    await user.keyboard('{Enter}');

    expect(getSidebar()).toHaveAttribute('data-open', 'true');

    await user.keyboard('{Escape}');

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(opener).toHaveFocus();
    expect(document.body).not.toHaveAttribute('data-dmk-scroll-lock');
    expect(screen.getByRole('main')).not.toHaveAttribute('inert');
    expect(opener.closest('[inert]')).toBeNull();
  });

  test('<ResponsiveSidebarAppLayout /> leaves focus alone when it moved out of the menu before it closed', async () => {
    const user = userEvent.setup();
    // Like a search panel outside the menu that a menu button opens.
    const outside = document.createElement('input');
    outside.setAttribute('aria-label', 'Search');
    document.body.append(outside);
    onTestFinished(() => outside.remove());
    function SearchButton() {
      const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
      return (
        <button
          type="button"
          onClick={() => {
            outside.focus();
            menu.disable();
          }}
        >
          Open search
        </button>
      );
    }
    render(
      <ThemeProvider injectCssCustomProperties={false}>
        <ResponsiveSidebarAppLayout
          header={
            <ResponsiveSidebarAppHeader logo="Logo">
              {null}
            </ResponsiveSidebarAppHeader>
          }
          sidebar={<SearchButton />}
        >
          Content
        </ResponsiveSidebarAppLayout>
      </ThemeProvider>,
    );
    await openMobileMenu(user);

    await user.click(screen.getByRole('button', { name: 'Open search' }));

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(outside).toHaveFocus();
  });

  test('<ResponsiveSidebarAppLayout /> gives focus back when it was lost to the body', async () => {
    const user = userEvent.setup();
    render(<App />);
    const opener = getMenuButtons()[0];
    await user.click(opener);
    act(() => (document.activeElement as HTMLElement).blur());

    expect(document.body).toHaveFocus();

    await user.keyboard('{Escape}');

    expect(opener).toHaveFocus();
  });

  test('<ResponsiveSidebarAppLayout /> stays open when a popup opened inside it handles Escape on document', async () => {
    const user = userEvent.setup();
    render(<App />);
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
  });

  test('<ResponsiveSidebarAppLayout /> stays open when a control in it handles Escape', async () => {
    const user = userEvent.setup();
    render(<App />);
    await openMobileMenu(user);
    // Like a SearchInput or popover in the sidebar that uses the Escape.
    getSidebar().addEventListener('keydown', (e) => e.preventDefault());

    await user.keyboard('{Escape}');

    expect(getSidebar()).toHaveAttribute('data-open', 'true');
  });

  // A Modal without onDismiss, or a Dialog while it saves, leaves Escape
  // alone on purpose. It must not close the menu behind it, and move focus
  // out of the modal.
  test.each([
    [
      'a Modal without onDismiss',
      <Modal key="modal" title="Locked">
        <button type="button">Inside</button>
      </Modal>,
    ],
    [
      'a Dialog while onConfirm runs',
      <Dialog
        key="dialog"
        isOpen
        title="Locked"
        onCancel={() => {}}
        onConfirm={() => new Promise<void>(() => {})}
      >
        Sure?
      </Dialog>,
    ],
  ])(
    '<ResponsiveSidebarAppLayout /> stays open on Escape in %s opened from it',
    async (_, modal) => {
      // jsdom has no layout. Ariakit only moves focus to elements that take
      // up room on the screen.
      const rects = vi
        .spyOn(HTMLElement.prototype, 'getClientRects')
        .mockImplementation(
          () => [new DOMRect(0, 0, 100, 20)] as unknown as DOMRectList,
        );
      Element.prototype.scrollIntoView = vi.fn();
      onTestFinished(() => rects.mockRestore());
      const user = userEvent.setup();
      function Opener() {
        const [open, setOpen] = useState(false);
        return (
          <>
            <button type="button" onClick={() => setOpen(true)}>
              Open
            </button>
            {open && modal}
          </>
        );
      }
      render(
        <ThemeProvider injectCssCustomProperties={false}>
          <ResponsiveSidebarAppLayout
            header={
              <ResponsiveSidebarAppHeader logo="Logo">
                {null}
              </ResponsiveSidebarAppHeader>
            }
            sidebar={<Opener />}
          >
            Content
          </ResponsiveSidebarAppLayout>
        </ThemeProvider>,
      );
      await openMobileMenu(user);
      await user.click(screen.getByRole('button', { name: 'Open' }));
      const dialog = await screen.findByRole('dialog', { name: 'Locked' });
      // Focus in the modal, on a button in it.
      const inside = within(dialog).getAllByRole('button').at(-1)!;
      await user.click(inside);

      expect(inside).toHaveFocus();

      await user.keyboard('{Escape}');

      // The modal hides the rest of the page from screen readers.
      expect(document.querySelector('aside')).toHaveAttribute(
        'data-open',
        'true',
      );
      expect(inside).toHaveFocus();
    },
  );

  // Like a "Log out" button in the menu that asks first. The modal and the
  // menu close in the same click. Ariakit puts back the body style it saw
  // when the modal opened, after the menu has unlocked the page.
  test('<ResponsiveSidebarAppLayout /> unlocks the page when a modal opened from it closes the menu', async () => {
    // Overlay scroll bars, as on phones: Ariakit then locks the body.
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(
      window.innerWidth,
    );
    const user = userEvent.setup();
    function LogOut() {
      const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Log out
          </button>
          {open && (
            <Modal title="Log out?">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  menu.disable();
                }}
              >
                Yes
              </button>
            </Modal>
          )}
        </>
      );
    }
    render(
      <ThemeProvider injectCssCustomProperties={false}>
        <ResponsiveSidebarAppLayout
          header={
            <ResponsiveSidebarAppHeader logo="Logo">
              {null}
            </ResponsiveSidebarAppHeader>
          }
          sidebar={<LogOut />}
        >
          Content
        </ResponsiveSidebarAppLayout>
      </ThemeProvider>,
    );
    await openMobileMenu(user);

    expect(document.body).toHaveAttribute('data-dmk-scroll-lock');

    await user.click(screen.getByRole('button', { name: 'Log out' }));
    await screen.findByRole('dialog', { name: 'Log out?' });

    await user.click(screen.getByRole('button', { name: 'Yes' }));
    await act(() => Promise.resolve());

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(document.body.style.overflow).toBe('');
    expect(document.body).not.toHaveAttribute('data-dmk-scroll-lock');
  });

  test('<ResponsiveSidebarAppLayout /> closes the menu on Escape from the body', async () => {
    const user = userEvent.setup();
    render(<App />);
    await openMobileMenu(user);
    (document.activeElement as HTMLElement).blur();

    const event = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      document.body.dispatchEvent(event);
    });

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    // So it does not also close a native <dialog> around the page.
    expect(event.defaultPrevented).toBe(true);
  });

  test('<ResponsiveSidebarAppLayout /> closes the menu from the button in the sidebar', async () => {
    const user = userEvent.setup();
    render(<App />);
    await openMobileMenu(user);

    await user.click(getMenuButtons()[1]);

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
  });

  test('<ResponsiveSidebarAppLayout /> closes the menu when the overlay is clicked', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await openMobileMenu(user);
    const overlay = getOverlay();

    expect(container.contains(overlay)).toBe(true);

    await user.click(overlay);

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    // Kept in the page, so it can fade out with the menu.
    expect(overlay).toHaveAttribute('data-open', 'false');
  });

  test('<ResponsiveSidebarAppSidebarMenuItem /> closes the menu on click', async () => {
    const user = userEvent.setup();
    render(<App />);
    await openMobileMenu(user);

    await user.click(screen.getByRole('link', { name: 'Home' }));

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
  });

  // A real router: a tap on a NavLink shows the next page in a transition,
  // and each page waits for its data.
  function RouterApp({
    pages,
    sidebarExtra,
  }: {
    pages: Record<string, Promise<string>>;
    sidebarExtra?: ReactNode;
  }) {
    return (
      <BrowserRouter>
        <ThemeProvider injectCssCustomProperties={false}>
          <ResponsiveSidebarAppLayout
            header={<ResponsiveSidebarAppHeader logo="Logo" />}
            sidebar={
              <nav>
                {Object.keys(pages).map((name) => (
                  <ResponsiveSidebarAppSidebarMenuItem
                    key={name}
                    as={NavLink}
                    to={`/${name}`}
                  >
                    {name}
                  </ResponsiveSidebarAppSidebarMenuItem>
                ))}
                {sidebarExtra}
              </nav>
            }
          >
            <Suspense fallback="Loading">
              <Routes>
                <Route path="/" element="Home page" />
                {Object.entries(pages).map(([name, page]) => (
                  <Route
                    key={name}
                    path={`/${name}`}
                    element={<WaitingPage page={page} />}
                  />
                ))}
              </Routes>
            </Suspense>
          </ResponsiveSidebarAppLayout>
        </ThemeProvider>
      </BrowserRouter>
    );
  }

  function WaitingPage({ page }: { page: Promise<string> }) {
    return use(page);
  }

  // The page waits, so React must try it again later. That needs an async
  // act, which userEvent does not work in.
  async function clickAndWait(element: HTMLElement) {
    await act(async () => {
      fireEvent.click(element);
    });
  }

  function deferred() {
    let resolve!: (value: string) => void;
    const promise = new Promise<string>((r) => (resolve = r));
    return { promise, resolve };
  }

  function getMain() {
    return screen.getByRole('main', { hidden: true });
  }

  function pressedItems() {
    return Array.from(document.querySelectorAll('[data-closing]')).map(
      (element) => element.textContent,
    );
  }

  beforeEach(() => window.history.replaceState(null, '', '/'));

  afterEach(() => window.history.replaceState(null, '', '/'));

  test('<ResponsiveSidebarAppSidebarMenuItem /> closes the menu when the new page shows, not before', async () => {
    const invoices = deferred();
    render(<RouterApp pages={{ Invoices: invoices.promise }} />);
    await clickAndWait(getMenuButtons()[0]);
    const item = screen.getByRole('link', { name: 'Invoices' });

    await clickAndWait(item);

    // The old page waits behind the open menu. The item looks pressed.
    expect(getSidebar()).toHaveAttribute('data-open', 'true');
    expect(pressedItems()).toEqual(['Invoices']);
    expect(getMain()).toHaveTextContent('Home page');

    await act(async () => invoices.resolve('Invoices page'));

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(pressedItems()).toEqual([]);
    expect(getMain()).toHaveTextContent('Invoices page');
    expect(getMain()).not.toHaveAttribute('inert');
  });

  test('<ResponsiveSidebarAppSidebarMenuItem /> leaves the menu open when it was opened again while the page loaded', async () => {
    const invoices = deferred();
    render(<RouterApp pages={{ Invoices: invoices.promise }} />);
    await clickAndWait(getMenuButtons()[0]);
    await clickAndWait(screen.getByRole('link', { name: 'Invoices' }));

    // Closed and opened again before the page is ready.
    await clickAndWait(getMenuButtons()[1]);

    expect(getSidebar()).toHaveAttribute('data-open', 'false');

    await clickAndWait(getMenuButtons()[0]);

    expect(getSidebar()).toHaveAttribute('data-open', 'true');

    await act(async () => invoices.resolve('Invoices page'));

    expect(getMain()).toHaveTextContent('Invoices page');
    expect(getSidebar()).toHaveAttribute('data-open', 'true');
  });

  test('<ResponsiveSidebarAppSidebarMenuItem /> leaves the menu closed when a toggle from the hook closed it while the page loaded', async () => {
    function CloseButton() {
      const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
      return (
        <button type="button" onClick={menu.toggle}>
          Close
        </button>
      );
    }
    const invoices = deferred();
    render(
      <RouterApp
        pages={{ Invoices: invoices.promise }}
        sidebarExtra={<CloseButton />}
      />,
    );
    await clickAndWait(getMenuButtons()[0]);
    await clickAndWait(screen.getByRole('link', { name: 'Invoices' }));

    await clickAndWait(screen.getByRole('button', { name: 'Close' }));

    expect(getSidebar()).toHaveAttribute('data-open', 'false');

    await act(async () => invoices.resolve('Invoices page'));

    expect(getMain()).toHaveTextContent('Invoices page');
    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(getMain()).not.toHaveAttribute('inert');
  });

  test('<ResponsiveSidebarAppSidebarMenuItem /> that is not a link closes the menu at once, also while its action waits', async () => {
    const saved = deferred();
    // A save left waiting would hold the transitions of the next tests.
    onTestFinished(() => saved.resolve('done'));
    render(
      <RouterApp
        pages={{}}
        sidebarExtra={
          <ResponsiveSidebarAppSidebarMenuItem
            as="button"
            type="button"
            onClick={() =>
              startTransition(async () => {
                await saved.promise;
              })
            }
          >
            Save
          </ResponsiveSidebarAppSidebarMenuItem>
        }
      />,
    );
    await clickAndWait(getMenuButtons()[0]);

    await clickAndWait(screen.getByRole('button', { name: 'Save' }));

    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(getMain()).not.toHaveAttribute('inert');
    expect(pressedItems()).toEqual([]);
  });

  test.each([
    ['opens in a new tab', { target: '_blank' }, {}],
    ['is a download', { download: true }, {}],
    ['is clicked with a modifier key', {}, { metaKey: true }],
  ])(
    '<ResponsiveSidebarAppSidebarMenuItem /> closes the menu at once when the link %s, also while an action waits',
    async (_, linkProps, clickProps) => {
      const saved = deferred();
      // A save left waiting would hold the transitions of the next tests.
      onTestFinished(() => saved.resolve('done'));
      render(
        <RouterApp
          pages={{}}
          sidebarExtra={
            <>
              <ResponsiveSidebarAppSidebarMenuItem
                as="button"
                type="button"
                onClick={() =>
                  startTransition(async () => {
                    await saved.promise;
                  })
                }
              >
                Save
              </ResponsiveSidebarAppSidebarMenuItem>
              <ResponsiveSidebarAppSidebarMenuItem href="#docs" {...linkProps}>
                Docs
              </ResponsiveSidebarAppSidebarMenuItem>
            </>
          }
        />,
      );
      // The save holds every transition until it is done.
      await clickAndWait(getMenuButtons()[0]);
      await clickAndWait(screen.getByRole('button', { name: 'Save' }));
      await clickAndWait(getMenuButtons()[0]);

      await act(async () => {
        fireEvent.click(screen.getByRole('link', { name: 'Docs' }), clickProps);
      });

      expect(getSidebar()).toHaveAttribute('data-open', 'false');
      expect(getMain()).not.toHaveAttribute('inert');
      expect(pressedItems()).toEqual([]);
    },
  );

  test('<ResponsiveSidebarAppSidebarMenuItem /> shows only the last tapped link as pressed', async () => {
    const invoices = deferred();
    const customers = deferred();
    render(
      <RouterApp
        pages={{ Invoices: invoices.promise, Customers: customers.promise }}
      />,
    );
    await clickAndWait(getMenuButtons()[0]);

    await clickAndWait(screen.getByRole('link', { name: 'Invoices' }));
    await clickAndWait(screen.getByRole('link', { name: 'Customers' }));

    expect(pressedItems()).toEqual(['Customers']);

    // The last page comes first. The first one can not press its link again.
    await act(async () => customers.resolve('Customers page'));

    expect(getMain()).toHaveTextContent('Customers page');
    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    expect(pressedItems()).toEqual([]);

    await act(async () => invoices.resolve('Invoices page'));

    expect(getMain()).toHaveTextContent('Customers page');
    expect(pressedItems()).toEqual([]);
  });

  test('<ResponsiveSidebarAppSidebarMenuItem /> keeps the menu open when the click is prevented', async () => {
    const user = userEvent.setup();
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
    await openMobileMenu(user);

    await user.click(screen.getByRole('button', { name: 'Stay' }));

    expect(getSidebar()).toHaveAttribute('data-open', 'true');
  });

  test('<ResponsiveSidebarAppLayout /> shows bars for iOS Safari only while the menu is open', async () => {
    // iOS Safari colors its bars at the screen edges from a fixed element
    // there. These give it the menu and dimmed colors (see the CSS).
    const user = userEvent.setup();
    // No fade: the end state at once.
    mockOverlayStyle((open) =>
      open
        ? { opacity: '1', visibility: 'visible' }
        : { opacity: '0', visibility: 'hidden' },
    );
    render(<App />);
    const top = getTopBar();
    const bottom = top.nextElementSibling as HTMLElement;

    expect(top).toHaveAttribute('data-safari-bar', 'top');
    expect(bottom).toHaveAttribute('data-safari-bar', 'bottom');

    for (const bar of [top, bottom]) {
      expect(bar.tagName).toBe('DIV');
      expect(bar).toHaveAttribute('aria-hidden', 'true');
      expect(bar).toBeEmptyDOMElement();
      expect(bar).not.toHaveAttribute('data-visible');
    }

    await openMobileMenu(user);
    for (const bar of [top, bottom]) {
      expect(bar).toHaveAttribute('data-visible');
      expect(bar.style.getPropertyValue('--safari-bar-progress')).toBe('100%');
    }

    await user.click(getMenuButtons()[1]);
    for (const bar of [top, bottom]) {
      expect(bar).not.toHaveAttribute('data-visible');
      expect(bar.style.getPropertyValue('--safari-bar-progress')).toBe('0%');
    }

    // Larger screens have no menu, and no bars.
    resizeScreen(1300);

    expect(getSidebar().nextElementSibling).toBe(
      screen.getByRole('main', { hidden: true }),
    );
  });

  test('<ResponsiveSidebarAppLayout /> changes the bars for iOS Safari with the overlay, as the menu slides and is swiped', async () => {
    // Safari reads the color of a bar only when a fixed element is added or
    // removed. So the colors follow the overlay in steps, and the top bar
    // is put back in its place after each step.
    const user = userEvent.setup();
    let opacity = '0';
    let visibility = 'hidden';
    mockOverlayStyle(() => ({ opacity, visibility }));
    const frames = mockFrames();
    const { unmount } = render(<App />);
    const overlay = getOverlay();
    // A running transition. jsdom has none.
    let running = false;
    overlay.getAnimations = () => (running ? [{} as Animation] : []);
    const top = getTopBar();
    const bottom = top.nextElementSibling as HTMLElement;
    const insertBefore = vi.spyOn(top.parentNode!, 'insertBefore');
    // Opening the menu also inserts focus guards next to the sidebar.
    const moves = () =>
      insertBefore.mock.calls.filter(([node]) => node === top);
    const runFrame = frames.run;
    const progress = () =>
      [top, bottom].map((bar) =>
        bar.hasAttribute('data-visible')
          ? bar.style.getPropertyValue('--safari-bar-progress')
          : 'hidden',
      );

    // Stops after a few frames without change.
    const settle = () => {
      for (let i = 0; i < 10; i++) {
        runFrame();
      }

      expect(frames).toHaveLength(0);
    };

    // Nothing runs until the overlay changes.
    expect(frames).toHaveLength(0);

    // The overlay shows, but has not started to fade in yet. Shown is an
    // add, so Safari looks at the bars.
    visibility = 'visible';
    await openMobileMenu(user);

    expect(progress()).toEqual(['0%', '0%']);
    expect(moves()).toHaveLength(0);

    // A new color: the top bar is put back, so Safari looks again.
    opacity = '0.304';
    runFrame();

    expect(progress()).toEqual(['30%', '30%']);
    expect(moves()).toHaveLength(1);
    expect(insertBefore).toHaveBeenCalledWith(top, bottom);

    // No change, nothing put back.
    runFrame();

    expect(moves()).toHaveLength(1);

    opacity = '1';
    runFrame();

    expect(progress()).toEqual(['100%', '100%']);
    expect(moves()).toHaveLength(2);

    settle();

    // The bars are still in their place, before <main>.
    expect(bottom.nextElementSibling).toBe(
      screen.getByRole('main', { hidden: true }),
    );

    // A swipe fades the overlay with an inline style.
    opacity = '0.5';
    await act(async () => overlay.style.setProperty('opacity', opacity));

    expect(progress()).toEqual(['50%', '50%']);
    expect(moves()).toHaveLength(3);

    // Swiped all the way, and held there: the overlay still covers the
    // header, so the bars stay.
    opacity = '0';
    await act(async () => overlay.style.setProperty('opacity', opacity));

    expect(progress()).toEqual(['0%', '0%']);
    expect(moves()).toHaveLength(4);

    settle();
    opacity = '1';
    await act(async () => overlay.style.setProperty('opacity', opacity));

    expect(progress()).toEqual(['100%', '100%']);

    settle();

    // Closed with a slow fade: it goes on while the transition runs, also
    // when the value does not change for a while.
    running = true;
    await user.keyboard('{Escape}');
    opacity = '0.01';
    runFrame();

    expect(progress()).toEqual(['1%', '1%']);

    for (let i = 0; i < 20; i++) {
      runFrame();
    }

    expect(frames).toHaveLength(1);

    // Faded out, but the overlay is not hidden yet: the bars stay.
    opacity = '0';
    runFrame();

    expect(progress()).toEqual(['0%', '0%']);
    expect(moves()).toHaveLength(7);

    // The transition ends with no change to an attribute. The bars go when
    // the overlay is hidden, and Safari finds the header again.
    running = false;
    visibility = 'hidden';
    runFrame();

    expect(progress()).toEqual(['hidden', 'hidden']);
    expect(moves()).toHaveLength(7);

    settle();

    // Unmounted while the overlay changes: the frame is canceled.
    await openMobileMenu(user);

    expect(frames).toHaveLength(1);

    unmount();

    expect(frames).toHaveLength(0);
  });

  test('<ResponsiveSidebarAppLayout /> leaves the bars for iOS Safari alone in other browsers', async () => {
    // Only WebKit colors its bars from fixed elements.
    const vendor = vi
      .spyOn(navigator, 'vendor', 'get')
      .mockReturnValue('Google Inc.');
    onTestFinished(() => vendor.mockRestore());
    const user = userEvent.setup();
    const styleSpy = vi.spyOn(window, 'getComputedStyle');
    onTestFinished(() => styleSpy.mockRestore());
    render(<App />);
    const overlay = getOverlay();
    const top = getTopBar();
    const bottom = top.nextElementSibling as HTMLElement;
    const insertBefore = vi.spyOn(top.parentNode!, 'insertBefore');
    // Opening the menu also inserts focus guards next to the sidebar.
    const moves = () =>
      insertBefore.mock.calls.filter(([node]) => node === top);

    await openMobileMenu(user);
    await user.keyboard('{Escape}');

    expect(getSidebar()).toHaveAttribute('data-open', 'false');

    for (const bar of [top, bottom]) {
      expect(bar).not.toHaveAttribute('data-visible');
      expect(bar).not.toHaveAttribute('style');
    }

    expect(moves()).toHaveLength(0);
    expect(styleSpy).not.toHaveBeenCalledWith(overlay);
  });

  test('<ResponsiveSidebarAppLayout /> fades the top bar for iOS Safari to the header color it has when the menu closes', async () => {
    // The header can change while the menu is open, like with a theme
    // switch in the menu. Safari shows the new color when the bars go.
    const user = userEvent.setup();
    let opacity = '0';
    mockOverlayStyle(() => ({ opacity, visibility: 'visible' }));
    const frames = mockFrames();
    const settle = () => {
      for (let i = 0; i < 10; i++) {
        frames.run();
      }

      expect(frames).toHaveLength(0);
    };
    render(
      <ResponsiveSidebarAppLayout
        header={
          <header
            style={{ position: 'fixed', backgroundColor: 'rgb(255, 255, 255)' }}
          >
            Logo
          </header>
        }
        sidebar="Sidebar"
      >
        Content
      </ResponsiveSidebarAppLayout>,
    );
    const overlay = getOverlay();
    const top = getTopBar();
    const header = document.querySelector('header')!;
    const headerColor = () => top.style.getPropertyValue('--safari-bar-header');

    await user.click(screen.getByRole('button', { name: 'Menu' }));

    expect(headerColor()).toBe('rgb(255, 255, 255)');

    opacity = '1';
    frames.run();
    settle();

    // Read again when a swipe starts, but not on each step of it.
    header.style.backgroundColor = 'rgb(0, 0, 128)';
    opacity = '0.8';
    await act(async () => overlay.style.setProperty('opacity', opacity));

    expect(headerColor()).toBe('rgb(0, 0, 128)');

    header.style.backgroundColor = 'rgb(0, 128, 128)';
    opacity = '0.7';
    await act(async () => overlay.style.setProperty('opacity', opacity));

    expect(headerColor()).toBe('rgb(0, 0, 128)');

    opacity = '1';
    await act(async () => overlay.style.setProperty('opacity', opacity));
    settle();

    // And when the menu closes, also while the bars still change.
    header.style.backgroundColor = 'rgb(128, 0, 0)';
    opacity = '0.9';
    await act(async () => overlay.style.setProperty('opacity', opacity));
    await user.keyboard('{Escape}');

    expect(frames).toHaveLength(1);
    expect(headerColor()).toBe('rgb(128, 0, 0)');
  });

  test('<ResponsiveSidebarAppLayout /> hides the bars for iOS Safari that an <Activity> kept while the menu closed', async () => {
    const user = userEvent.setup();
    let opacity = '0';
    let visibility = 'visible';
    mockOverlayStyle(() => ({ opacity, visibility }));
    const frames = mockFrames();
    function Page({ mode }: { mode: 'visible' | 'hidden' }) {
      return (
        <Activity mode={mode}>
          <App />
        </Activity>
      );
    }
    const { rerender } = render(<Page mode="visible" />);
    const top = getTopBar();
    const bottom = top.nextElementSibling as HTMLElement;
    const shown = () =>
      [top, bottom].map((bar) => bar.hasAttribute('data-visible'));

    // Hidden while the menu fades out.
    await openMobileMenu(user);
    await user.keyboard('{Escape}');
    opacity = '0.27';
    frames.run();

    expect(shown()).toEqual([true, true]);

    rerender(<Page mode="hidden" />);

    expect(frames).toHaveLength(0);

    // The fade ended while it was hidden.
    opacity = '0';
    visibility = 'hidden';
    rerender(<Page mode="visible" />);

    expect(shown()).toEqual([false, false]);
  });

  test('<ResponsiveSidebarAppLayout /> does nothing for the bars for iOS Safari when it shows up closed', () => {
    mockOverlayStyle(() => ({ opacity: '0', visibility: 'hidden' }));
    const frames = mockFrames();
    render(<App />);

    expect(frames).toHaveLength(0);
  });

  test.each([
    ['an opaque color', 'rgb(0, 0, 128)', 'rgb(0, 0, 128)'],
    [
      'a mostly opaque color, made solid',
      'rgba(0, 0, 128, 0.8)',
      'rgb(0, 0, 128)',
    ],
    [
      'a see-through color, blended with the page',
      'rgba(0, 0, 128, 0.5)',
      'color-mix(in srgb, rgb(0, 0, 128) 50%, var(--colors-surface))',
    ],
    [
      'a see-through color with a slash',
      'rgb(0 0 128 / 25%)',
      'color-mix(in srgb, rgb(0 0 128) 25%, var(--colors-surface))',
    ],
    ['another color function', 'oklch(0.5 0.1 200)', 'oklch(0.5 0.1 200)'],
    [
      'a mostly opaque color from color-mix(), made solid',
      'color(srgb 0 0 0.5 / 0.9)',
      'color(srgb 0 0 0.5)',
    ],
    [
      'another see-through color function',
      'oklch(0.5 0.1 200 / 0.5)',
      'color-mix(in srgb, oklch(0.5 0.1 200) 50%, var(--colors-surface))',
    ],
    ['no color', 'rgba(0, 0, 0, 0)', 'var(--colors-surface)'],
    ['the transparent keyword', 'transparent', 'var(--colors-surface)'],
  ])(
    '<ResponsiveSidebarAppLayout /> dims the background of the header behind the notch, with %s',
    async (_, background, expected) => {
      const user = userEvent.setup();
      const getComputedStyle = window.getComputedStyle.bind(window);
      const spy = vi
        .spyOn(window, 'getComputedStyle')
        .mockImplementation((element) => {
          const style = getComputedStyle(element);
          if (element.tagName !== 'HEADER') {
            return style;
          }
          return new Proxy(style, {
            get: (target, key) =>
              key === 'backgroundColor'
                ? background
                : Reflect.get(target, key, target),
          });
        });
      onTestFinished(() => spy.mockRestore());
      render(
        <ResponsiveSidebarAppLayout
          header={<header style={{ position: 'fixed' }}>Logo</header>}
          sidebar="Sidebar"
        >
          Content
        </ResponsiveSidebarAppLayout>,
      );
      const top = getTopBar();

      await user.click(screen.getByRole('button', { name: 'Menu' }));

      expect(top.style.getPropertyValue('--safari-bar-header')).toBe(expected);
    },
  );

  test('<ResponsiveSidebarAppLayout /> reads the header color again each time the menu opens', async () => {
    const user = userEvent.setup();
    const navy = 'rgb(0, 0, 128)';
    function OpenButton() {
      const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
      return (
        <button type="button" onClick={menu.enable}>
          Open
        </button>
      );
    }

    function Page({ header }: { header: ReactNode }) {
      return (
        <ResponsiveSidebarAppLayout header={header} sidebar="Sidebar">
          <OpenButton />
        </ResponsiveSidebarAppLayout>
      );
    }
    const { rerender } = render(
      <Page
        header={
          // A wrapper around the fixed header is looked through.
          <div>
            <header style={{ position: 'fixed', backgroundColor: navy }}>
              Logo
            </header>
          </div>
        }
      />,
    );
    const top = getTopBar();
    const open = async () => {
      await user.click(screen.getByRole('button', { name: 'Open' }));

      expect(getSidebar()).toHaveAttribute('data-open', 'true');
    };

    await open();

    expect(top.style.getPropertyValue('--safari-bar-header')).toBe(navy);

    await user.keyboard('{Escape}');

    // Without a color, Safari shows the page there.
    document.querySelector('header')!.style.backgroundColor = 'transparent';
    await open();

    expect(top.style.getPropertyValue('--safari-bar-header')).toBe(
      'var(--colors-surface)',
    );

    await user.keyboard('{Escape}');

    // A header that is not fixed is not behind the notch: the page is.
    rerender(<Page header={<header style={{ backgroundColor: navy }} />} />);
    await open();

    expect(top.style.getPropertyValue('--safari-bar-header')).toBe(
      'var(--colors-surface)',
    );

    await user.keyboard('{Escape}');

    // A sticky header counts too.
    rerender(
      <Page
        header={
          <header style={{ position: 'sticky', backgroundColor: navy }} />
        }
      />,
    );
    await open();

    expect(top.style.getPropertyValue('--safari-bar-header')).toBe(navy);

    await user.keyboard('{Escape}');

    // No header: the page.
    rerender(<Page header={null} />);
    await open();

    expect(top.style.getPropertyValue('--safari-bar-header')).toBe(
      'var(--colors-surface)',
    );
  });

  test('<ResponsiveSidebarAppLayout /> opens the menu when the screen gets big', () => {
    render(<App />);

    resizeScreen(1300);

    expect(getSidebar()).toHaveAttribute('data-open', 'true');
    expect(getMenuButtons()).toHaveLength(0);
  });

  test('<ResponsiveSidebarAppLayout /> unlocks the page when it unmounts with the menu open', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await openMobileMenu(user);

    unmount();

    expect(document.body).not.toHaveAttribute('data-dmk-scroll-lock');
  });
});

test('<ResponsiveSidebarAppLayout /> works on a phone without a ThemeProvider', async () => {
  mockScreenWidth(400);
  const user = userEvent.setup();
  render(<Layout />);

  // The JavaScript agrees with the CSS in styles.css: this is a phone.
  expect(getSidebar()).toHaveAttribute('data-open', 'false');
  expect(getMenuButtons()).toHaveLength(2);

  await openMobileMenu(user);

  expect(getSidebar()).toHaveAttribute('data-open', 'true');
});

describe('<ResponsiveSidebarAppHeader actions />', () => {
  function renderHeader(header: ReactNode, width = 400) {
    mockScreenWidth(width);
    render(
      <ResponsiveSidebarAppLayout header={header} sidebar={null}>
        Content
      </ResponsiveSidebarAppLayout>,
    );
    return screen.getByText('Logo').closest<HTMLElement>('.header-test')!;
  }

  const account = <button type="button">Account</button>;
  const search = <input aria-label="Search" />;

  test('puts the actions on the row with the logo on a phone', () => {
    const header = renderHeader(
      <ResponsiveSidebarAppHeader
        className="header-test"
        logo="Logo"
        actions={account}
      />,
    );

    const [logoRow, actions, children] = header.children;

    expect(within(logoRow as HTMLElement).getByText('Logo')).toBeVisible();
    expect(
      within(logoRow as HTMLElement).getByRole('button', { name: 'Menu' }),
    ).toBeInTheDocument();
    expect(actions).toContainElement(
      screen.getByRole('button', { name: 'Account' }),
    );
    // No children: an empty box, that the CSS hides.
    expect(children).toBeEmptyDOMElement();
    expect((children as HTMLElement).matches(':empty')).toBe(true);
    expect(header.className).toMatch(/withActions/);
  });

  test('has the order of the rows on a phone: logo, actions, children', () => {
    const header = renderHeader(
      <ResponsiveSidebarAppHeader
        className="header-test"
        logo="Logo"
        actions={account}
      >
        {search}
      </ResponsiveSidebarAppHeader>,
    );

    const [, actions, children] = header.children;

    expect(actions).toContainElement(
      screen.getByRole('button', { name: 'Account' }),
    );
    expect(children).toContainElement(screen.getByLabelText('Search'));
  });

  test('puts the children between the logo and the actions on desktop', () => {
    const header = renderHeader(
      <ResponsiveSidebarAppHeader
        className="header-test"
        logo="Logo"
        actions={account}
      >
        {search}
      </ResponsiveSidebarAppHeader>,
      1000,
    );

    const [, children, actions] = header.children;

    expect(children).toContainElement(screen.getByLabelText('Search'));
    expect(actions).toContainElement(
      screen.getByRole('button', { name: 'Account' }),
    );
  });

  test('keeps the state of the children when the screen size changes', async () => {
    const user = userEvent.setup();
    renderHeader(
      <ResponsiveSidebarAppHeader
        className="header-test"
        logo="Logo"
        actions={account}
      >
        {search}
      </ResponsiveSidebarAppHeader>,
      1000,
    );
    await user.type(screen.getByLabelText('Search'), 'hello');

    resizeScreen(400);

    expect(screen.getByLabelText('Search')).toHaveValue('hello');
  });

  test.each([
    ['an empty list', []],
    ['false', false],
    ['a component that renders nothing', <Nothing key="nothing" />],
  ])('gives children that are %s no row', (_, empty) => {
    const header = renderHeader(
      <ResponsiveSidebarAppHeader
        className="header-test"
        logo="Logo"
        actions={account}
      >
        {empty}
      </ResponsiveSidebarAppHeader>,
    );

    expect(header.children[2].matches(':empty')).toBe(true);
  });

  test.each([
    ['false', false],
    ['null', null],
    ['an empty string', ''],
  ])('takes %s as no actions', (_, empty) => {
    const header = renderHeader(
      <ResponsiveSidebarAppHeader
        className="header-test"
        logo="Logo"
        actions={empty}
      >
        {search}
      </ResponsiveSidebarAppHeader>,
    );

    // The search is in a box the CSS leaves out (`display: contents`).
    expect(header.children[2]).toContainElement(
      screen.getByLabelText('Search'),
    );
    expect(header.className).not.toMatch(/withActions/);
  });

  test('keeps what the user typed when the actions show up and go', async () => {
    const user = userEvent.setup();
    const header = (signedIn: boolean) => (
      <ResponsiveSidebarAppHeader
        className="header-test"
        logo="Logo"
        actions={signedIn && account}
      >
        {search}
      </ResponsiveSidebarAppHeader>
    );
    mockScreenWidth(400);
    const { rerender } = render(
      <ResponsiveSidebarAppLayout header={header(false)} sidebar={null}>
        Content
      </ResponsiveSidebarAppLayout>,
    );
    const input = screen.getByLabelText('Search');
    await user.type(input, 'draft');

    for (const signedIn of [true, false]) {
      rerender(
        <ResponsiveSidebarAppLayout header={header(signedIn)} sidebar={null}>
          Content
        </ResponsiveSidebarAppLayout>,
      );

      expect(screen.getByLabelText('Search')).toBe(input);
      expect(input).toHaveValue('draft');
      expect(input).toHaveFocus();
    }
  });

  test('makes a one-row header lower on phones, unless headerHeight is set', () => {
    // jsdom does not run CSS, so check the compiled CSS.
    const { css } = compile(
      path.join(__dirname, 'ResponsiveSidebarApp.module.scss'),
      { loadPaths: [__dirname] },
    );
    const rules = css
      .split('}')
      .map((rule) => rule.replace(/\s+/g, ' ').trim());

    // The style attribute from `headerHeight` wins over this rule.
    expect(rules).toContain(
      '.root:has(.withActions):not(:has(.withActions > .headerChildren:not(:empty))) { --header-height: var(--dmk-sidebar-mobile-if-true, calc(44px + 2 * var(--spacing-m))) var(--dmk-sidebar-mobile-if-false, 120px);',
    );
    expect(rules).toContain(
      '.withActions > .headerChildren:empty { display: none;',
    );
  });
});

function Nothing() {
  return null;
}

describe('server rendering', () => {
  test('leaves the layout to CSS, so it is right on every screen', () => {
    mockScreenWidth(400);
    const container = document.createElement('div');
    container.innerHTML = renderToString(<App />);
    const sidebar = container.querySelector('aside')!;

    // Without a menu state the CSS shows the sidebar on large screens
    // only. Both menu buttons are there, and the CSS hides them on large
    // screens.
    expect(sidebar).not.toHaveAttribute('data-open');
    expect(sidebar).not.toHaveAttribute('inert');
    expect(
      container.querySelectorAll('button[data-open="false"]'),
    ).toHaveLength(2);
    expect(
      container
        .querySelector<HTMLElement>('.app')!
        .style.getPropertyValue('--dmk-sidebar-mobile-if-true'),
    ).toBe(
      'var(--dmk-bp-0, var(--dmk-invalid)) var(--dmk-bp-1,) var(--dmk-bp-2,)',
    );
  });

  test('hydrates on a phone with the menu closed', async () => {
    mockScreenWidth(400);
    const container = document.createElement('div');
    container.innerHTML = renderToString(<App />);
    document.body.appendChild(container);
    onTestFinished(() => container.remove());

    const onRecoverableError = vi.fn();
    await act(async () => {
      const root = hydrateRoot(container, <App />, { onRecoverableError });
      onTestFinished(() => act(() => root.unmount()));
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(getSidebar()).toHaveAttribute('data-open', 'false');
    // The server renders the desktop state first, which is open.
    expect(getSidebar()).not.toHaveAttribute('data-slides');
    expect(getSidebar()).toHaveAttribute('inert');
    expect(document.body).not.toHaveAttribute('data-dmk-scroll-lock');
    expect(document.activeElement).toBe(document.body);
  });

  test('hydrates on desktop with the sidebar open', async () => {
    mockScreenWidth(1300);
    const container = document.createElement('div');
    container.innerHTML = renderToString(<App />);
    document.body.appendChild(container);
    onTestFinished(() => container.remove());

    await act(async () => {
      const root = hydrateRoot(container, <App />);
      onTestFinished(() => act(() => root.unmount()));
    });

    expect(getSidebar()).toHaveAttribute('data-open', 'true');
    expect(getSidebar()).not.toHaveAttribute('inert');
    expect(getMenuButtons()).toHaveLength(0);
  });
});

test('useResponsiveSidebarAppLayoutGlobalSidebar() lets content open and close the menu', async () => {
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
  render(
    <App>
      <Toggle />
    </App>,
  );

  await user.click(screen.getByRole('button', { name: 'Toggle' }));

  expect(getSidebar()).toHaveAttribute('data-open', 'true');
});

test('useResponsiveSidebarAppLayoutGlobalSidebar() gives a toggle that keeps working when it is saved', async () => {
  const user = userEvent.setup();
  mockScreenWidth(400);
  // A keyboard shortcut that keeps the toggle from the first render.
  function Shortcut() {
    const { toggle } = useResponsiveSidebarAppLayoutGlobalSidebar();
    const [savedToggle] = useState(() => toggle);
    useEffect(() => {
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'm') {
          savedToggle();
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [savedToggle]);
    return null;
  }
  render(
    <App>
      <Shortcut />
    </App>,
  );

  await user.keyboard('m');

  expect(getSidebar()).toHaveAttribute('data-open', 'true');

  await user.keyboard('m');

  expect(getSidebar()).toHaveAttribute('data-open', 'false');
  expect(screen.getByRole('main')).not.toHaveAttribute('inert');
});

test('useResponsiveSidebarAppLayoutGlobalSidebar() can not hide the sidebar on desktop', async () => {
  const user = userEvent.setup();
  mockScreenWidth(1300);
  function Close() {
    const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
    return (
      <button type="button" onClick={menu.disable}>
        {menu.value ? 'Close' : 'Closed'}
      </button>
    );
  }
  render(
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

test('<ResponsiveSidebarAppSidebarSection /> opens and closes its content', async () => {
  const user = userEvent.setup();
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

  await user.click(button);

  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
  expect(button).not.toHaveAttribute('aria-controls');
});

test('<ResponsiveSidebarAppSidebarSection defaultOpen={false} /> starts closed', async () => {
  const user = userEvent.setup();
  render(
    <ResponsiveSidebarAppSidebarSection title="Account" defaultOpen={false}>
      <a href="#profile">Profile</a>
    </ResponsiveSidebarAppSidebarSection>,
  );

  expect(screen.queryByText('Profile')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Account' })).not.toHaveAttribute(
    'aria-controls',
  );

  await user.click(screen.getByRole('button', { name: 'Account' }));

  expect(screen.getByText('Profile')).toBeInTheDocument();
});

test('<ResponsiveSidebarAppLayout /> ignores Escape during IME composition', async () => {
  mockScreenWidth(400);
  const user = userEvent.setup();
  render(<App />);
  await openMobileMenu(user);

  const sidebar = getSidebar();

  expect(sidebar).toHaveAttribute('data-open', 'true');

  fireEvent.keyDown(sidebar, { key: 'Escape', isComposing: true });
  fireEvent.keyDown(sidebar, { key: 'Escape', keyCode: 229 });

  expect(sidebar).toHaveAttribute('data-open', 'true');

  fireEvent.keyDown(sidebar, { key: 'Escape', isComposing: false });

  expect(sidebar).toHaveAttribute('data-open', 'false');
});

describe('pull to refresh', () => {
  function setStandalone(standalone: boolean) {
    Object.defineProperty(navigator, 'standalone', {
      value: standalone,
      configurable: true,
    });
    onTestFinished(() => {
      delete (navigator as { standalone?: boolean }).standalone;
    });
  }

  function PullApp(
    props: Partial<Parameters<typeof ResponsiveSidebarAppLayout>[0]>,
  ) {
    return (
      <ThemeProvider injectCssCustomProperties={false}>
        <ResponsiveSidebarAppLayout
          header="Header"
          sidebar="Sidebar"
          {...props}
        >
          {props.children ?? <a href="#item">Item</a>}
        </ResponsiveSidebarAppLayout>
      </ThemeProvider>
    );
  }

  // Returns false when the move was stopped with preventDefault.
  function pull(element: Element) {
    fireEvent.touchStart(element, {
      touches: [{ clientX: 100, clientY: 100 }],
    });
    const moved = fireEvent.touchMove(element, {
      touches: [{ clientX: 100, clientY: 200 }],
    });
    fireEvent.touchEnd(element, { touches: [] });
    return moved;
  }

  // `location.reload` can not be replaced in jsdom. jsdom reports the
  // reload it can not do on its own console instead. Takes those reports
  // until the test ends, so they are not printed, and gives them back.
  function captureJsdomReports() {
    const { virtualConsole } = (
      globalThis as unknown as { jsdom: { virtualConsole: EventEmitter } }
    ).jsdom;
    const printers = virtualConsole.listeners('jsdomError');
    const reports: string[] = [];

    virtualConsole.removeAllListeners('jsdomError');
    virtualConsole.on('jsdomError', (error) => reports.push(error.message));
    onTestFinished(() => {
      virtualConsole.removeAllListeners('jsdomError');
      printers.forEach((printer) =>
        virtualConsole.on('jsdomError', printer as (error: Error) => void),
      );
    });
    return reports;
  }

  beforeEach(() => {
    mockScreenWidth(400);
  });

  test('refreshes when the app runs from the home screen', () => {
    setStandalone(true);
    const onRefresh = vi.fn(() => new Promise(() => {}));
    render(<PullApp onRefresh={onRefresh} />);

    const moved = pull(screen.getByText('Item'));

    expect(moved).toBe(false);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true');
  });

  test('reloads the page when onRefresh is left out', () => {
    setStandalone(true);
    const reports = captureJsdomReports();

    render(<PullApp />);

    pull(screen.getByText('Item'));

    expect(reports).toEqual([
      'Not implemented: navigation to another Document',
    ]);
  });

  test('leaves the pull to the browser in a tab', () => {
    setStandalone(false);
    const onRefresh = vi.fn();
    render(<PullApp onRefresh={onRefresh} />);

    const moved = pull(screen.getByText('Item'));

    expect(moved).toBe(true);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  test('pullToRefresh={false} turns it off', () => {
    setStandalone(true);
    const onRefresh = vi.fn();
    render(<PullApp onRefresh={onRefresh} pullToRefresh={false} />);

    const moved = pull(screen.getByText('Item'));

    expect(moved).toBe(true);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  test('a PullToRefresh in the page takes the pull first', () => {
    setStandalone(true);
    const onRefresh = vi.fn();
    const onPageRefresh = vi.fn();
    render(
      <PullApp onRefresh={onRefresh}>
        <PullToRefresh onRefresh={onPageRefresh}>
          <a href="#item">Item</a>
        </PullToRefresh>
      </PullApp>,
    );

    pull(screen.getByText('Item'));

    expect(onPageRefresh).toHaveBeenCalledTimes(1);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  test('a disabled PullToRefresh in the page does not hand the pull to the layout', () => {
    setStandalone(true);
    const onRefresh = vi.fn();
    const onListRefresh = vi.fn();
    const page = (disabled: boolean) => (
      <PullApp onRefresh={onRefresh}>
        <PullToRefresh onRefresh={onListRefresh} disabled={disabled}>
          <a href="#item">Item</a>
        </PullToRefresh>
        <p>Outside</p>
      </PullApp>
    );
    const { rerender } = render(page(true));

    const moved = pull(screen.getByText('Item'));

    expect(moved).toBe(true);
    expect(onListRefresh).not.toHaveBeenCalled();
    expect(onRefresh).not.toHaveBeenCalled();

    // Outside the list the layout still refreshes.
    pull(screen.getByText('Outside'));

    expect(onRefresh).toHaveBeenCalledTimes(1);

    // Turned on again, the list refreshes.
    rerender(page(false));
    pull(screen.getByText('Item'));

    expect(onListRefresh).toHaveBeenCalledTimes(1);
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  test('leaves a drag in a multiline field to the field, so the draft stays', async () => {
    setStandalone(true);
    const user = userEvent.setup();
    const onRefresh = vi.fn();
    render(
      <PullApp onRefresh={onRefresh}>
        <Input multiline rows={6} label="Notes" />
        <p>Outside</p>
      </PullApp>,
    );
    const field = screen.getByRole('textbox', { name: 'Notes' });
    await user.type(field, 'A long draft');

    const moved = pull(field);

    expect(moved).toBe(true);
    expect(onRefresh).not.toHaveBeenCalled();
    expect(field).toHaveValue('A long draft');

    pull(screen.getByText('Outside'));

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  test('keeps the page mounted when standalone mode is known after hydration', async () => {
    setStandalone(true);
    const onRefresh = vi.fn();
    const app = (
      <PullApp onRefresh={onRefresh}>
        <input aria-label="Name" />
      </PullApp>
    );
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });

    // Testing Library does not know this root. Unmount it, also when an
    // expect fails, so the spinner timer does not update a removed page.
    const container = document.createElement('div');
    let root: Root | undefined;
    container.innerHTML = renderToString(app);
    document.body.appendChild(container);
    onTestFinished(() => {
      act(() => root?.unmount());
      container.remove();
    });

    const field = screen.getByRole('textbox', { name: 'Name' });
    const onRecoverableError = vi.fn();
    await act(async () => {
      root = hydrateRoot(container, app, { onRecoverableError });
    });

    pull(screen.getByRole('main'));

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'Name' })).toBe(field);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true');

    const timers = vi.getTimerCount();
    act(() => root!.unmount());
    root = undefined;

    // The spinner timer is cleared with the page.
    expect(vi.getTimerCount()).toBeLessThan(timers);
  });
});

describe('hideHeaderOnScroll', () => {
  // jsdom has no layout. A page of 3000px in a screen of 768px
  // (`innerHeight`), with an 80px header.
  const page = () => document.scrollingElement ?? document.documentElement;

  function setPageHeight(height: number) {
    Object.defineProperty(page(), 'scrollHeight', {
      value: height,
      configurable: true,
    });
  }

  function mockPage() {
    setPageHeight(3000);
    onTestFinished(() => {
      delete (page() as { scrollHeight?: number }).scrollHeight;
      document.body.style.position = '';
      Object.defineProperty(window, 'scrollY', {
        value: 0,
        configurable: true,
      });
    });
  }

  function testHeader() {
    const header = document.querySelector<HTMLElement>('.test-header')!;
    Object.defineProperty(header, 'offsetHeight', {
      value: 80,
      configurable: true,
    });
    return header;
  }

  function renderApp(
    props: { hideHeaderOnScroll?: boolean } = {},
    header: ReactNode = (
      <ResponsiveSidebarAppHeader logo="Logo" className="test-header" />
    ),
  ) {
    const layout = (hideHeaderOnScroll = props.hideHeaderOnScroll) => (
      <ResponsiveSidebarAppLayout
        header={header}
        sidebar={<nav />}
        hideHeaderOnScroll={hideHeaderOnScroll}
      >
        Content
      </ResponsiveSidebarAppLayout>
    );
    const result = render(layout());
    return {
      ...result,
      header: testHeader(),
      setHideHeaderOnScroll: (value: boolean) => result.rerender(layout(value)),
    };
  }

  function setScrollY(top: number) {
    Object.defineProperty(window, 'scrollY', {
      value: top,
      configurable: true,
    });
  }

  function scrollTo(frames: ReturnType<typeof mockFrames>, top: number) {
    setScrollY(top);
    fireEvent.scroll(window);
    frames.run();
  }

  const SCROLLED_AWAY = 'data-scrolled-away';

  test('hides the header on phones while the page scrolls down, and shows it after a scroll up', () => {
    mockScreenWidth(400);
    mockPage();
    const frames = mockFrames();
    const { header } = renderApp();

    scrollTo(frames, 60);

    // The header still has room at the top.
    expect(header).not.toHaveAttribute(SCROLLED_AWAY);

    scrollTo(frames, 500);

    expect(header).toHaveAttribute(SCROLLED_AWAY);

    scrollTo(frames, 490);

    // A small move up leaves it hidden.
    expect(header).toHaveAttribute(SCROLLED_AWAY);

    scrollTo(frames, 470);

    expect(header).not.toHaveAttribute(SCROLLED_AWAY);

    scrollTo(frames, 480);

    expect(header).toHaveAttribute(SCROLLED_AWAY);

    scrollTo(frames, 40);

    expect(header).not.toHaveAttribute(SCROLLED_AWAY);
  });

  test('reads the scroll once per frame', () => {
    mockScreenWidth(400);
    mockPage();
    const frames = mockFrames();
    renderApp();

    setScrollY(500);
    fireEvent.scroll(window);
    fireEvent.scroll(window);

    expect(frames.length).toBe(1);
  });

  test('keeps the header hidden when iOS lets the page bounce at the end', () => {
    mockScreenWidth(400);
    mockPage();
    const frames = mockFrames();
    const { header } = renderApp();
    const end = 3000 - window.innerHeight;

    scrollTo(frames, end + 60);
    scrollTo(frames, end);

    expect(header).toHaveAttribute(SCROLLED_AWAY);

    // A bounce at the top shows it, like the top of the page.
    scrollTo(frames, -40);

    expect(header).not.toHaveAttribute(SCROLLED_AWAY);
  });

  test('hides a header in a wrapper, and measures it, not a hidden element before it', () => {
    mockScreenWidth(400);
    mockPage();
    const frames = mockFrames();
    const { header } = renderApp(
      {},
      <>
        <div hidden />
        <header>
          <ResponsiveSidebarAppHeader logo="Logo" className="test-header" />
        </header>
      </>,
    );

    scrollTo(frames, 40);

    // Within the 80px of the header, not the 0px of the hidden element.
    expect(header).not.toHaveAttribute(SCROLLED_AWAY);

    scrollTo(frames, 500);

    expect(header).toHaveAttribute(SCROLLED_AWAY);
  });

  test('leaves a header in the content alone', () => {
    mockScreenWidth(400);
    mockPage();
    const frames = mockFrames();
    render(
      <ResponsiveSidebarAppLayout
        header={
          <ResponsiveSidebarAppHeader logo="Logo" className="test-header" />
        }
        sidebar={<nav />}
      >
        <ResponsiveSidebarAppHeader logo="Page" className="content-header" />
      </ResponsiveSidebarAppLayout>,
    );
    testHeader();

    scrollTo(frames, 500);

    expect(document.querySelector('.test-header')).toHaveAttribute(
      SCROLLED_AWAY,
    );
    expect(document.querySelector('.content-header')).not.toHaveAttribute(
      SCROLLED_AWAY,
    );
  });

  // On iOS, Ariakit locks the page under a Modal with a fixed body. The page
  // is at the top until the Modal closes.
  function lock(frames: ReturnType<typeof mockFrames>) {
    document.body.style.position = 'fixed';
    scrollTo(frames, 0);
  }

  // Ariakit puts the body back and scrolls in the same task. The page is at
  // `top` when the layout sees that the lock ended, and runs its frame.
  async function unlock(frames: ReturnType<typeof mockFrames>, top: number) {
    setScrollY(top);
    await act(async () => {
      document.body.style.position = '';
    });
    frames.run();
  }

  // An instant scroll back is there when the lock ends. A smooth one is
  // still at the top, and moves in later frames.
  describe.each([
    { shown: true, start: [500, 470] },
    { shown: false, start: [500] },
  ])('when the header is shown: $shown', ({ shown, start }) => {
    const before = start.at(-1)!;

    test.each([
      { restore: 'in one step', unlockAt: before, steps: [] },
      { restore: 'smoothly', unlockAt: 0, steps: [120, 300, before] },
    ])(
      'leaves it as it was when a Modal locks the page and it scrolls back $restore',
      async ({ unlockAt, steps }) => {
        mockScreenWidth(400);
        mockPage();
        const frames = mockFrames();
        const { header } = renderApp();

        start.forEach((top) => scrollTo(frames, top));

        expect(header.hasAttribute(SCROLLED_AWAY)).toBe(!shown);

        lock(frames);

        expect(header.hasAttribute(SCROLLED_AWAY)).toBe(!shown);

        await unlock(frames, unlockAt);

        expect(header.hasAttribute(SCROLLED_AWAY)).toBe(!shown);

        for (const top of steps) {
          scrollTo(frames, top);

          expect(header.hasAttribute(SCROLLED_AWAY)).toBe(!shown);
        }

        // Back where it was, so a scroll down hides it again.
        scrollTo(frames, before + 30);

        expect(header).toHaveAttribute(SCROLLED_AWAY);
      },
    );
  });

  test('takes a move away from where the page was, after the lock, as a scroll', async () => {
    mockScreenWidth(400);
    mockPage();
    const frames = mockFrames();
    const { header } = renderApp();

    scrollTo(frames, 500);
    lock(frames);
    await unlock(frames, 0);
    scrollTo(frames, 300);

    expect(header).toHaveAttribute(SCROLLED_AWAY);

    // The user scrolls up on the way back.
    scrollTo(frames, 250);

    expect(header).not.toHaveAttribute(SCROLLED_AWAY);
  });

  test('shows the header when the Modal made the page too short to scroll back', async () => {
    mockScreenWidth(400);
    mockPage();
    const frames = mockFrames();
    const { header } = renderApp();

    scrollTo(frames, 1000);
    lock(frames);

    // The Modal removes a long list. The page fits the screen, so it can
    // not scroll back, and there is no scroll event.
    setPageHeight(window.innerHeight);
    await unlock(frames, 0);

    expect(header).not.toHaveAttribute(SCROLLED_AWAY);
  });

  test('shows the header when the page stays at the top after the lock', async () => {
    mockScreenWidth(400);
    mockPage();
    const frames = mockFrames();
    const { header } = renderApp();

    scrollTo(frames, 1000);
    lock(frames);

    // Nothing scrolls the page back, so there is no scroll event.
    await unlock(frames, 0);
    for (let i = 0; i < 18; i++) {
      frames.run();
    }

    // It may still scroll back smoothly.
    expect(header).toHaveAttribute(SCROLLED_AWAY);

    frames.run();

    expect(header).not.toHaveAttribute(SCROLLED_AWAY);
    expect(frames.length).toBe(0);
  });

  test('takes the page from where a smooth scroll back stops', async () => {
    mockScreenWidth(400);
    mockPage();
    const frames = mockFrames();
    const { header } = renderApp();

    scrollTo(frames, 1000);
    scrollTo(frames, 970);
    lock(frames);
    await unlock(frames, 0);
    for (let i = 0; i < 15; i++) {
      frames.run();
    }
    scrollTo(frames, 300);
    for (let i = 0; i < 15; i++) {
      frames.run();
    }

    // A move starts the count again.
    expect(header).not.toHaveAttribute(SCROLLED_AWAY);
    expect(frames.length).toBe(1);

    // A touch stops it at 400.
    scrollTo(frames, 400);
    while (frames.length) {
      frames.run();
    }
    scrollTo(frames, 430);

    expect(header).toHaveAttribute(SCROLLED_AWAY);
  });

  test('keeps the header hidden when the page scrolls back as far as it can after the lock', async () => {
    mockScreenWidth(400);
    mockPage();
    const frames = mockFrames();
    const { header } = renderApp();

    scrollTo(frames, 1000);
    lock(frames);

    setPageHeight(window.innerHeight + 500);
    await unlock(frames, 500);

    expect(header).toHaveAttribute(SCROLLED_AWAY);

    scrollTo(frames, 530);

    expect(header).toHaveAttribute(SCROLLED_AWAY);
  });

  test('stops while a Suspense fallback hides the layout, and starts again after', async () => {
    mockScreenWidth(400);
    mockPage();
    const frames = mockFrames();

    let resolve = () => {};
    const promise = new Promise<void>((r) => {
      resolve = r;
    });

    function Child({ wait }: { wait: boolean }) {
      if (wait) {
        use(promise);
      }
      return null;
    }

    const app = (wait: boolean) => (
      <Suspense fallback="Loading">
        <ResponsiveSidebarAppLayout
          header={
            <ResponsiveSidebarAppHeader logo="Logo" className="test-header" />
          }
          sidebar={<nav />}
        >
          <Child wait={wait} />
        </ResponsiveSidebarAppLayout>
      </Suspense>
    );

    const { rerender } = render(app(false));
    const header = testHeader();

    scrollTo(frames, 500);

    // A frame waits when the layout is hidden.
    setScrollY(400);
    fireEvent.scroll(window);

    expect(frames.length).toBe(1);

    await act(async () => rerender(app(true)));

    expect(screen.getByText('Loading')).toBeInTheDocument();
    expect(frames.length).toBe(0);
    expect(header).not.toHaveAttribute(SCROLLED_AWAY);

    // The fallback is shorter, and the page goes to the top.
    setScrollY(0);
    fireEvent.scroll(window);

    expect(frames.length).toBe(0);

    await act(async () => {
      resolve();
      await promise;
    });

    expect(screen.queryByText('Loading')).not.toBeInTheDocument();

    scrollTo(frames, 600);

    expect(header).toHaveAttribute(SCROLLED_AWAY);
  });

  test('keeps the header on larger screens, and shows it when the screen grows', () => {
    mockScreenWidth(400);
    mockPage();
    const frames = mockFrames();
    const { header } = renderApp();

    scrollTo(frames, 500);

    expect(header).toHaveAttribute(SCROLLED_AWAY);

    resizeScreen(1300);

    expect(header).not.toHaveAttribute(SCROLLED_AWAY);

    scrollTo(frames, 1000);

    expect(header).not.toHaveAttribute(SCROLLED_AWAY);
    expect(frames.length).toBe(0);
  });

  test('keeps the header with hideHeaderOnScroll={false}, and shows it when the prop turns off', () => {
    mockScreenWidth(400);
    mockPage();
    const frames = mockFrames();
    const { header, setHideHeaderOnScroll } = renderApp();

    scrollTo(frames, 500);

    expect(header).toHaveAttribute(SCROLLED_AWAY);

    setHideHeaderOnScroll(false);

    expect(header).not.toHaveAttribute(SCROLLED_AWAY);

    scrollTo(frames, 1000);

    expect(header).not.toHaveAttribute(SCROLLED_AWAY);
  });

  test('stops listening on unmount', () => {
    mockScreenWidth(400);
    mockPage();
    const frames = mockFrames();
    const { unmount } = renderApp();
    setScrollY(500);
    fireEvent.scroll(window);

    unmount();

    expect(frames.length).toBe(0);

    fireEvent.scroll(window);

    expect(frames.length).toBe(0);
  });
});
