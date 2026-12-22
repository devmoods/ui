import { type EventEmitter } from 'node:events';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Activity } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { PullToRefresh } from './PullToRefresh';
import {
  ResponsiveMobileAppContentView,
  ResponsiveMobileAppHeader,
  ResponsiveMobileAppLayout,
} from './ResponsiveMobileApp';

let frames: Map<number, FrameRequestCallback>;
let nextFrameId: number;
let scrollTop: number;

function flushFrames() {
  act(() => {
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach((callback) => callback(0));
  });
}

function scrollTo(top: number) {
  scrollTop = top;
  fireEvent.scroll(window);
  flushFrames();
}

function getTitle() {
  // The small title in the nav bar. The big heading is hidden from screen
  // readers.
  return screen.getByRole('heading', { level: 1 });
}

beforeEach(() => {
  frames = new Map();
  nextFrameId = 1;
  scrollTop = 0;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    const id = nextFrameId++;
    frames.set(id, callback);
    return id;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    frames.delete(id);
  });
  const scrollElement = document.scrollingElement || document.documentElement;
  Object.defineProperty(scrollElement, 'scrollTop', {
    configurable: true,
    get: () => scrollTop,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

test('<ResponsiveMobileAppLayout /> reads a number as pixels', () => {
  const { container } = render(
    <ResponsiveMobileAppLayout header={<header>Header</header>} maxWidth={600}>
      Content
    </ResponsiveMobileAppLayout>,
  );
  const root = container.firstChild as HTMLElement;

  expect(root.style.getPropertyValue('--max-width')).toBe('600px');
});

test('<ResponsiveMobileAppLayout /> shows the header and the content', () => {
  const { container } = render(
    <ResponsiveMobileAppLayout
      header={<header>Header</header>}
      maxWidth="600px"
      className="app"
      style={{ color: 'red' }}
    >
      Content
    </ResponsiveMobileAppLayout>,
  );
  const root = container.firstChild as HTMLElement;

  expect(screen.getByText('Header')).toBeInTheDocument();
  expect(screen.getByRole('main')).toHaveTextContent('Content');
  expect(root).toHaveClass('app');
  expect(root.style.color).toBe('red');
  expect(root.style.getPropertyValue('--max-width')).toBe('600px');
});

test('<ResponsiveMobileAppHeader /> shows the title and the actions', () => {
  const { container } = render(
    <ResponsiveMobileAppHeader title="Inbox" height={120}>
      <button type="button">Edit</button>
    </ResponsiveMobileAppHeader>,
  );

  expect(getTitle()).toHaveTextContent('Inbox');
  expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  expect(
    (container.firstChild as HTMLElement).style.getPropertyValue(
      '--header-height',
    ),
  ).toBe('120px');
});

test('<ResponsiveMobileAppHeader /> has a default height', () => {
  const { container } = render(
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>,
  );

  expect(
    (container.firstChild as HTMLElement).style.getPropertyValue(
      '--header-height',
    ),
  ).toBe('96px');
});

test('<ResponsiveMobileAppHeader /> shows the small title after scrolling down', () => {
  render(
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>,
  );
  flushFrames();

  expect(getTitle().className).not.toMatch(/visible/);

  scrollTo(50);

  expect(getTitle().className).toMatch(/visible/);

  // Still past the limit: no change.
  scrollTo(60);

  expect(getTitle().className).toMatch(/visible/);

  scrollTo(10);

  expect(getTitle().className).not.toMatch(/visible/);
});

test('<ResponsiveMobileAppHeader /> ignores tiny scroll changes', () => {
  render(
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>,
  );
  flushFrames();

  scrollTo(0.5);

  expect(getTitle().className).not.toMatch(/visible/);
});

test('<ResponsiveMobileAppHeader /> only handles the last scroll in a frame', () => {
  render(
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>,
  );
  flushFrames();

  scrollTop = 50;
  fireEvent.scroll(window);
  fireEvent.scroll(window);

  expect(frames.size).toBe(1);

  flushFrames();

  expect(getTitle().className).toMatch(/visible/);
});

test('<ResponsiveMobileAppHeader /> shows the small title when it mounts scrolled down', () => {
  scrollTop = 100;
  render(
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>,
  );
  flushFrames();

  expect(getTitle().className).toMatch(/visible/);

  scrollTo(0);

  expect(getTitle().querySelector('button')).toHaveProperty('tabIndex', -1);
});

test('<ResponsiveMobileAppHeader /> hides the small title when shown again at the top', () => {
  scrollTop = 100;
  const header = (
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>
  );
  const { rerender } = render(<Activity mode="visible">{header}</Activity>);
  flushFrames();

  expect(getTitle().className).toMatch(/visible/);

  rerender(<Activity mode="hidden">{header}</Activity>);
  scrollTop = 0;
  rerender(<Activity mode="visible">{header}</Activity>);
  flushFrames();

  expect(getTitle().className).not.toMatch(/visible/);
});

test('<ResponsiveMobileAppHeader /> works when the frame id is 0', () => {
  window.requestAnimationFrame = vi.fn(() => 0);
  const { unmount } = render(
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>,
  );

  fireEvent.scroll(window);
  unmount();

  expect(window.cancelAnimationFrame).not.toHaveBeenCalled();
});

test('<ResponsiveMobileAppHeader /> stops listening on unmount', () => {
  const { unmount } = render(
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>,
  );
  unmount();

  expect(window.cancelAnimationFrame).toHaveBeenCalled();

  fireEvent.scroll(window);

  expect(frames.size).toBe(0);
});

test('<ResponsiveMobileAppHeader /> scrolls to the top when the title is clicked', async () => {
  const user = userEvent.setup();
  window.scrollTo = vi.fn();
  render(
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>,
  );

  await user.click(screen.getByRole('button', { name: 'Inbox' }));

  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
});

test('<ResponsiveMobileAppHeader /> scrolls to the top without motion when the user asks for less', async () => {
  const user = userEvent.setup();
  window.scrollTo = vi.fn();
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList,
  );
  render(
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>,
  );

  await user.click(screen.getByRole('button', { name: 'Inbox' }));

  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
});

test('<ResponsiveMobileAppHeader /> the small title is a button only while it shows', async () => {
  const user = userEvent.setup();
  window.scrollTo = vi.fn();
  render(
    <>
      <ResponsiveMobileAppHeader title="Inbox">
        {null}
      </ResponsiveMobileAppHeader>
      <button type="button">After</button>
    </>,
  );
  flushFrames();
  const button = screen.getByRole('button', { name: 'Inbox' });

  // Hidden at the top, so Tab goes past it.
  await user.tab();

  expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();

  scrollTo(50);
  await user.tab();
  await user.tab();

  expect(button).toHaveFocus();

  await user.keyboard('{Enter}');

  expect(window.scrollTo).toHaveBeenCalledTimes(1);

  scrollTo(0);

  expect(button).toHaveAttribute('tabindex', '-1');
});

test('<ResponsiveMobileAppContentView /> renders as another element', () => {
  render(
    <ResponsiveMobileAppContentView as="section" aria-label="Body">
      Text
    </ResponsiveMobileAppContentView>,
  );

  expect(screen.getByRole('region', { name: 'Body' })).toHaveTextContent(
    'Text',
  );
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
    props: Partial<Parameters<typeof ResponsiveMobileAppLayout>[0]>,
  ) {
    return (
      <ResponsiveMobileAppLayout header={<header>Header</header>} {...props}>
        {props.children ?? <a href="#item">Item</a>}
      </ResponsiveMobileAppLayout>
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
    const onListRefresh = vi.fn();
    render(
      <PullApp onRefresh={onRefresh}>
        <PullToRefresh onRefresh={onListRefresh}>
          <a href="#item">Item</a>
        </PullToRefresh>
      </PullApp>,
    );

    pull(screen.getByText('Item'));

    expect(onListRefresh).toHaveBeenCalledTimes(1);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  test('keeps the page mounted when standalone mode is known after hydration', async () => {
    setStandalone(true);
    const onRefresh = vi.fn(() => new Promise(() => {}));
    const app = (
      <PullApp onRefresh={onRefresh}>
        <input aria-label="Name" />
      </PullApp>
    );

    // Testing Library does not know this root. Unmount it, also when an
    // expect fails.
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
  });
});
