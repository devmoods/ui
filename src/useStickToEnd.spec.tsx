import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ReactNode, useRef } from 'react';
import { renderToString } from 'react-dom/server';

import { useStickToEnd, type UseStickToEndOptions } from './useStickToEnd';

class MockObserver {
  static last: MockObserver;
  observed = new Set<Element>();
  disconnected = false;

  constructor(public callback: () => void) {
    MockObserver.last = this;
  }

  observe(element: Element) {
    this.observed.add(element);
  }

  unobserve(element: Element) {
    this.observed.delete(element);
  }

  disconnect() {
    this.disconnected = true;
  }
}

// jsdom has no layout. The area shows 100px of its content.
let contentHeight: number;
let areaHeight: number;

function layout(area: HTMLElement) {
  // The ref runs on each render.
  if (Object.hasOwn(area, 'scrollTop')) {
    return;
  }
  let top = 0;
  // Never further than the end, like in a browser.
  const clamp = (value: number) =>
    Math.max(0, Math.min(value, contentHeight - areaHeight));
  Object.defineProperties(area, {
    scrollHeight: { configurable: true, get: () => contentHeight },
    clientHeight: { configurable: true, get: () => areaHeight },
    scrollTop: {
      configurable: true,
      get: () => clamp(top),
      set: (value: number) => {
        top = clamp(value);
      },
    },
  });
}

function Log({
  children,
  hidden = false,
  id = 'log',
  ...options
}: UseStickToEndOptions & {
  children?: ReactNode;
  hidden?: boolean;
  id?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { atEnd, scrollToEnd } = useStickToEnd(ref, options);

  return (
    <>
      {!hidden && (
        <div
          key={id}
          role="log"
          ref={(element) => {
            if (element) {
              layout(element);
            }
            ref.current = element;
          }}
        >
          {children}
        </div>
      )}
      {!atEnd && <span>Reading</span>}
      <button onClick={scrollToEnd}>Latest</button>
    </>
  );
}

const area = () => screen.getByRole('log');
const reading = () => screen.queryByText('Reading') !== null;

function scrollTo(top: number) {
  area().scrollTop = top;
  fireEvent.scroll(area());
}

const resize = (content: number, height = areaHeight) => {
  contentHeight = content;
  areaHeight = height;
  act(() => MockObserver.last.callback());
};

const finger = (id: number, target: Element = area()) => ({
  changedTouches: [{ identifier: id, target } as unknown as Touch],
});

beforeEach(() => {
  contentHeight = 500;
  areaHeight = 100;
  vi.stubGlobal('ResizeObserver', MockObserver);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('starts at the end', () => {
  render(<Log>Hello</Log>);

  expect(area().scrollTop).toBe(400);
  expect(reading()).toBe(false);
});

test('follows new text, also right in the area', async () => {
  const { rerender } = render(<Log>One</Log>);

  contentHeight = 600;
  rerender(<Log>One two</Log>);

  await vi.waitFor(() => expect(area().scrollTop).toBe(500));
});

test('follows when the content or the area changes size', () => {
  render(
    <Log>
      <p>Hello</p>
    </Log>,
  );

  expect([...MockObserver.last.observed]).toEqual([
    area(),
    screen.getByText('Hello'),
  ]);

  resize(700);
  expect(area().scrollTop).toBe(600);

  resize(700, 50);
  expect(area().scrollTop).toBe(650);
});

test('observes the parts that come and go, and not those further in', async () => {
  const { rerender } = render(
    <Log>
      <p key="a">One</p>
    </Log>,
  );
  const observer = MockObserver.last;

  rerender(
    <Log>
      <p key="b">
        <b>Two</b>
      </p>
      text
    </Log>,
  );
  await vi.waitFor(() =>
    expect([...observer.observed]).toEqual([
      area(),
      screen.getByText('Two').parentElement,
    ]),
  );

  rerender(
    <Log>
      <p key="b">
        <b>Two</b>
        <i>Three</i>
      </p>
    </Log>,
  );
  await act(async () => {});

  expect(observer.observed.size).toBe(2);
});

test('stays when the user scrolls up, until they are back at the end', () => {
  render(<Log>Hello</Log>);

  scrollTo(300);
  expect(reading()).toBe(true);
  resize(600);
  expect(area().scrollTop).toBe(300);

  // Down, but not to the end.
  scrollTo(400);
  resize(700);
  expect(area().scrollTop).toBe(400);
  expect(reading()).toBe(true);

  // About a line from the end counts.
  scrollTo(570);
  expect(reading()).toBe(false);
  resize(800);
  expect(area().scrollTop).toBe(700);
});

test('a small move up is enough to stop following', () => {
  render(<Log>Hello</Log>);

  scrollTo(390);
  expect(reading()).toBe(false);

  resize(520);
  expect(area().scrollTop).toBe(390);
  expect(reading()).toBe(false);
  resize(600);
  expect(reading()).toBe(true);
});

test('content that grows before the scroll event is not the user', () => {
  render(<Log>Hello</Log>);

  contentHeight = 600;
  fireEvent.scroll(area());

  expect(reading()).toBe(false);
  resize(600);
  expect(area().scrollTop).toBe(500);
});

test('content that gets shorter keeps it at the end', () => {
  render(<Log>Hello</Log>);

  contentHeight = 300;
  fireEvent.scroll(area());
  resize(400);

  expect(area().scrollTop).toBe(300);
});

test('waits while a finger is on it', () => {
  render(<Log>Hello</Log>);

  fireEvent.touchStart(area(), finger(1));
  fireEvent.touchStart(area(), finger(2));
  scrollTo(380);
  resize(510);
  expect(area().scrollTop).toBe(380);

  fireEvent.touchEnd(area(), finger(1));
  expect(area().scrollTop).toBe(380);
  fireEvent.touchEnd(area(), finger(2));
  expect(area().scrollTop).toBe(410);
});

test('a finger that scrolls up stops it', () => {
  render(<Log>Hello</Log>);

  fireEvent.touchStart(area(), finger(1));
  scrollTo(300);
  fireEvent.touchEnd(area(), finger(1));
  resize(600);

  expect(area().scrollTop).toBe(300);
  expect(reading()).toBe(true);
});

test('follows again when the touched line was taken out of the page', async () => {
  const { rerender } = render(
    <Log>
      <p key="a">One</p>
    </Log>,
  );
  const line = screen.getByText('One');
  fireEvent.touchStart(line, finger(1, line));

  rerender(
    <Log>
      <p key="b">Two</p>
    </Log>,
  );
  await act(async () => {});
  resize(600);
  expect(area().scrollTop).toBe(400);
  fireEvent.touchCancel(line, finger(1, line));

  expect(area().scrollTop).toBe(500);
});

test('what the user unfolds stays in place', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(
    <Log>
      <button aria-expanded={false}>
        <b>More</b>
      </button>
    </Log>,
  );

  await user.click(screen.getByText('More'));
  await user.click(screen.getByText('More'));
  resize(560);
  resize(800);
  expect(area().scrollTop).toBe(400);
  expect(reading()).toBe(false);

  act(() => {
    vi.advanceTimersByTime(500);
  });
  expect(reading()).toBe(true);
  resize(900);
  expect(area().scrollTop).toBe(400);
});

test('follows after a click that unfolds nothing', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(
    <Log>
      <p>Hello</p>
      <button aria-expanded={false}>Menu</button>
    </Log>,
  );

  await user.click(screen.getByText('Hello'));
  resize(600);
  expect(area().scrollTop).toBe(500);

  await user.click(screen.getByText('Menu'));
  act(() => {
    vi.advanceTimersByTime(500);
  });
  resize(700);
  expect(area().scrollTop).toBe(600);
});

describe('scrollToEnd', () => {
  const setup = async (props: UseStickToEndOptions = {}) => {
    const user = userEvent.setup();
    render(<Log {...props}>Hello</Log>);
    area().scrollTo = vi.fn();
    scrollTo(100);
    expect(reading()).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Latest' }));
  };

  test('scrolls smoothly, and follows again', async () => {
    await setup();

    expect(area().scrollTo).toHaveBeenCalledWith({
      top: 500,
      behavior: 'smooth',
    });
    expect(reading()).toBe(false);
    // On the way down.
    scrollTo(200);
    expect(reading()).toBe(false);
    resize(600);
    expect(area().scrollTop).toBe(500);
  });

  test('is instant when the app asks for it', async () => {
    await setup({ behavior: 'instant' });

    expect(area().scrollTo).toHaveBeenCalledWith({
      top: 500,
      behavior: 'instant',
    });
  });

  test('is instant with reduced motion', async () => {
    const matchMedia = vi
      .spyOn(window, 'matchMedia')
      .mockReturnValue({ matches: true } as MediaQueryList);
    await setup();
    matchMedia.mockRestore();

    expect(area().scrollTo).toHaveBeenCalledWith({
      top: 500,
      behavior: 'instant',
    });
  });

  test('does nothing without an area', async () => {
    render(<Log hidden />);

    await userEvent.click(screen.getByRole('button', { name: 'Latest' }));

    expect(reading()).toBe(false);
  });
});

test('an area that comes later, or a new one, starts at its end', () => {
  const { rerender } = render(<Log hidden />);
  rerender(<Log>Chat</Log>);
  expect(area().scrollTop).toBe(400);

  scrollTo(100);
  expect(reading()).toBe(true);
  const first = MockObserver.last;
  rerender(<Log id="terminal">Terminal</Log>);

  expect(first.disconnected).toBe(true);
  expect(area().scrollTop).toBe(400);
  expect(reading()).toBe(false);
});

test('works without ResizeObserver, and on the server', async () => {
  vi.stubGlobal('ResizeObserver', undefined);
  expect(renderToString(<Log>Hello</Log>)).toContain('Hello');
  const { rerender } = render(
    <Log>
      <p key="a">One</p>
    </Log>,
  );

  contentHeight = 600;
  rerender(
    <Log>
      <p key="b">Two</p>
    </Log>,
  );

  await vi.waitFor(() => expect(area().scrollTop).toBe(500));
});
