import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Activity } from 'react';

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

test('layout, header, and content view render slots, dimensions, and custom elements', () => {
  const first = render(
    <ResponsiveMobileAppLayout
      header={<header>Header</header>}
      maxWidth="600px"
      className="app"
      style={{ color: 'red' }}
    >
      Content
    </ResponsiveMobileAppLayout>,
  );
  const root = first.container.firstChild as HTMLElement;
  expect(screen.getByText('Header')).toBeInTheDocument();
  expect(screen.getByRole('main')).toHaveTextContent('Content');
  expect(root).toHaveClass('app');
  expect(root.style.color).toBe('red');
  expect(root.style.getPropertyValue('--max-width')).toBe('600px');
  first.unmount();

  // Numeric maxWidth becomes pixels.
  const numeric = render(
    <ResponsiveMobileAppLayout header={<header>Header</header>} maxWidth={600}>
      Content
    </ResponsiveMobileAppLayout>,
  );
  expect(
    (numeric.container.firstChild as HTMLElement).style.getPropertyValue(
      '--max-width',
    ),
  ).toBe('600px');
  numeric.unmount();

  // Header shows title, actions, custom height, and default height (96px).
  const customHeader = render(
    <ResponsiveMobileAppHeader title="Inbox" height={120}>
      <button type="button">Edit</button>
    </ResponsiveMobileAppHeader>,
  );
  expect(getTitle()).toHaveTextContent('Inbox');
  expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  expect(
    (customHeader.container.firstChild as HTMLElement).style.getPropertyValue(
      '--header-height',
    ),
  ).toBe('120px');
  customHeader.unmount();

  const defaultHeader = render(
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>,
  );
  expect(
    (defaultHeader.container.firstChild as HTMLElement).style.getPropertyValue(
      '--header-height',
    ),
  ).toBe('96px');
  defaultHeader.unmount();

  render(
    <ResponsiveMobileAppContentView as="section" aria-label="Body">
      Text
    </ResponsiveMobileAppContentView>,
  );
  expect(screen.getByRole('region', { name: 'Body' })).toHaveTextContent(
    'Text',
  );
});

test('<ResponsiveMobileAppHeader /> toggles small title on scroll, ignores tiny scrolls, and coalesces rAF', () => {
  render(
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>,
  );
  flushFrames();
  expect(getTitle().className).not.toMatch(/visible/);

  // Ignores tiny scroll changes.
  scrollTo(0.5);
  expect(getTitle().className).not.toMatch(/visible/);

  // Only handles the last scroll in a single animation frame.
  scrollTop = 50;
  fireEvent.scroll(window);
  fireEvent.scroll(window);
  expect(frames.size).toBe(1);
  flushFrames();
  expect(getTitle().className).toMatch(/visible/);

  // Still past the limit: stays visible.
  scrollTo(60);
  expect(getTitle().className).toMatch(/visible/);

  // Back near the top: hides again.
  scrollTo(10);
  expect(getTitle().className).not.toMatch(/visible/);
});

test('<ResponsiveMobileAppHeader /> syncs small title when mounted scrolled down and across Activity visibility', () => {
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

test('<ResponsiveMobileAppHeader /> cleans up scroll listeners and handles frame id 0', () => {
  const first = render(
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>,
  );
  first.unmount();
  expect(window.cancelAnimationFrame).toHaveBeenCalled();

  fireEvent.scroll(window);
  expect(frames.size).toBe(0);

  vi.mocked(window.cancelAnimationFrame).mockClear();
  window.requestAnimationFrame = vi.fn(() => 0);
  const second = render(
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>,
  );
  fireEvent.scroll(window);
  second.unmount();
  expect(window.cancelAnimationFrame).not.toHaveBeenCalled();
});

test('<ResponsiveMobileAppHeader /> scrolls to top on click, respecting reduced motion', async () => {
  const user = userEvent.setup();
  window.scrollTo = vi.fn();

  const first = render(
    <ResponsiveMobileAppHeader title="Inbox">{null}</ResponsiveMobileAppHeader>,
  );
  await user.click(screen.getByRole('button', { name: 'Inbox' }));
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  first.unmount();

  vi.mocked(window.scrollTo).mockClear();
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

test('<ResponsiveMobileAppHeader /> makes the small title a tabbable button only while visible', async () => {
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
