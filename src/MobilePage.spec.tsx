import styles from './MobilePage.module.scss';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { renderToString } from 'react-dom/server';
import { type Mock } from 'vitest';

import { LocaleProvider } from './LocaleProvider';
import { MobileNavigationStack } from './MobileNavigationStack';
import { MobilePage, scrollPageToTop } from './MobilePage';
import { Switch } from './Switch';

class MockIntersectionObserver {
  static all: MockIntersectionObserver[] = [];
  observed: HTMLElement[] = [];
  disconnected = false;

  constructor(
    public callback: IntersectionObserverCallback,
    public options: IntersectionObserverInit,
  ) {
    MockIntersectionObserver.all.push(this);
  }

  observe(element: HTMLElement) {
    this.observed.push(element);
  }

  disconnect() {
    this.disconnected = true;
  }

  /** `mark` is a class in the CSS, and `top` is where the mark is, in a box from 100 to 500. */
  move(
    mark: 'pageStart' | 'titleEnd' | 'pageEnd',
    top: number,
    rootBounds: { top: number; bottom: number } | null = {
      top: 100,
      bottom: 500,
    },
  ) {
    const target = this.observed.find((el) =>
      el.classList.contains(styles[mark]),
    );
    const box = rootBounds ?? { top: 0, bottom: window.innerHeight };
    act(() =>
      this.callback(
        [
          {
            target,
            isIntersecting: top + 1 >= box.top && top <= box.bottom,
            boundingClientRect: { top, bottom: top + 1 },
            rootBounds,
          } as unknown as IntersectionObserverEntry,
        ],
        this as unknown as IntersectionObserver,
      ),
    );
  }
}

const observers = () =>
  MockIntersectionObserver.all.filter(({ disconnected }) => !disconnected);

const observer = () => observers()[0];

const page = () => screen.getByTestId('page');

function Box({ children }: { children: ReactNode }) {
  return (
    <div data-testid="box" style={{ overflow: 'auto' }}>
      {children}
    </div>
  );
}

let scrollWindow: Mock;
let scrolled: Element[];

beforeEach(() => {
  MockIntersectionObserver.all = [];
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  scrollWindow = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  scrolled = [];
  Element.prototype.scrollTo = function scrollTo() {
    scrolled.push(this);
  };
  Element.prototype.scrollBy = () => {};
});

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'scrollTo');
  Reflect.deleteProperty(Element.prototype, 'scrollBy');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the bar', () => {
  test('has the title, the subtitle and more at both ends', () => {
    render(
      <MobilePage title="Trips" subtitle="12 places" start="Start" end="End">
        Hello
      </MobilePage>,
    );

    const bar = screen.getByText('Start').closest('header')!;

    expect(bar).toHaveTextContent('StartTrips12 placesEnd');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Trips' }),
    ).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('leaves no empty parts', () => {
    render(
      <MobilePage title="Trips" subtitle={false} start={null} end="">
        Hello
      </MobilePage>,
    );

    const heading = screen.getByRole('heading', { level: 1 });

    expect(heading.parentElement!.children).toHaveLength(1);
    expect(heading.closest('header')!.children).toHaveLength(1);
  });

  test('goes back without the event', async () => {
    const onBack = vi.fn();
    render(<MobilePage title="Bergen" onBack={onBack} />);

    await userEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(onBack).toHaveBeenCalledExactlyOnceWith();
    expect(scrollWindow).not.toHaveBeenCalled();
  });

  test('names the button after its picture and the language', () => {
    const { rerender } = render(
      <LocaleProvider locale="nb-NO">
        <MobilePage title="Bergen" onBack={() => {}} />
      </LocaleProvider>,
    );

    expect(screen.getByRole('button', { name: 'Tilbake' })).toBeVisible();

    rerender(
      <LocaleProvider locale="nb-NO">
        <MobilePage title="Bergen" onBack={() => {}} backIcon="close" />
      </LocaleProvider>,
    );

    expect(screen.getByRole('button', { name: 'Lukk' })).toBeVisible();
  });
});

test('gives its element the props, style and ref of the user', () => {
  const ref = { current: null as HTMLElement | null };
  render(
    <MobilePage
      as="main"
      title="Trips"
      ref={ref}
      id="trips"
      className="mine"
      style={{ color: 'red' }}
      barAppearance="solid"
      toolbar="Tools"
    />,
  );

  const main = screen.getByRole('main');

  expect(ref.current).toBe(main);
  expect(main).toHaveAttribute('id', 'trips');
  expect(main).toHaveClass('mine');
  expect(main.style.color).toBe('red');
  // The title is the heading, and not a tooltip on the page.
  expect(main).not.toHaveAttribute('title');
});

test('has one heading with a large title', () => {
  const { rerender } = render(
    <MobilePage title="Trips" subtitle="12 places" largeTitle />,
  );

  expect(screen.getAllByText('Trips')).toHaveLength(2);
  expect(screen.getAllByText('12 places')).toHaveLength(2);
  expect(screen.getAllByRole('heading')).toHaveLength(1);
  expect(screen.getByRole('heading').closest('header')).toBeNull();

  // The page does not scroll, so a large title would never go away.
  rerender(<MobilePage title="Trips" largeTitle scroll="content" />);

  expect(screen.getAllByText('Trips')).toHaveLength(1);
});

test('warns about a control in a large title, as it does not work in the bar', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { rerender } = render(<MobilePage title="Trips" largeTitle />);
  rerender(<MobilePage title={<button>Rename</button>} />);

  expect(warn).not.toHaveBeenCalled();

  rerender(<MobilePage title={<button>Rename</button>} largeTitle />);

  expect(warn).toHaveBeenCalledExactlyOnceWith(
    expect.stringContaining('Put it in start or end'),
  );

  const [inBar, large] = screen.getAllByText('Rename');

  expect(inBar.closest('[inert]')).not.toBeNull();
  expect(large.closest('[inert]')).toBeNull();
});

describe('marks for the lines and the title', () => {
  test('come when content is under the bars, with no render', () => {
    const renders = vi.fn();
    function Content() {
      renders();
      return null;
    }
    render(
      <Box>
        <MobilePage
          data-testid="page"
          title="Trips"
          largeTitle
          toolbar="Tools"
          subtitle={<Content />}
        />
      </Box>,
    );
    renders.mockClear();

    expect(observer().options.root).toBe(screen.getByTestId('box'));

    observer().move('pageStart', 98);

    expect(page()).toHaveAttribute('data-scrolled');
    expect(page()).not.toHaveAttribute('data-title-gone');

    observer().move('titleEnd', 90);

    expect(page()).toHaveAttribute('data-title-gone');

    observer().move('pageEnd', 700);

    expect(page()).toHaveAttribute('data-more');

    observer().move('pageStart', 100);
    observer().move('titleEnd', 130);
    observer().move('pageEnd', 499);
    for (const mark of ['scrolled', 'title-gone', 'more']) {
      expect(page()).not.toHaveAttribute(`data-${mark}`);
    }

    expect(renders).not.toHaveBeenCalled();
  });

  test('are not there for a page further down, or one scrolled past', () => {
    render(<MobilePage data-testid="page" title="Trips" />);

    expect(observer().options.root).toBeNull();

    observer().move('pageStart', 5000, null);

    expect(page()).not.toHaveAttribute('data-scrolled');

    observer().move('pageEnd', 5000, null);

    expect(page()).toHaveAttribute('data-more');

    observer().move('pageStart', -50, null);

    expect(page()).toHaveAttribute('data-scrolled');

    observer().move('pageEnd', -50, null);

    expect(page()).not.toHaveAttribute('data-more');
  });

  test('go away with what they are for', () => {
    const { rerender } = render(
      <MobilePage data-testid="page" title="Trips" largeTitle />,
    );
    observer().move('titleEnd', 0);
    observer().move('pageStart', 0);

    rerender(<MobilePage data-testid="page" title="Trips" scroll="content" />);

    expect(page()).not.toHaveAttribute('data-title-gone');
    expect(page()).not.toHaveAttribute('data-scrolled');
    expect(observers()).toHaveLength(0);
  });

  test('belong to the page they are in', () => {
    render(
      <MobilePage data-testid="page" title="Outer" largeTitle>
        <MobilePage title="Inner" largeTitle />
      </MobilePage>,
    );

    const observed = observers().flatMap((item) => item.observed);

    expect(observed).toHaveLength(6);
    expect(new Set(observed).size).toBe(6);
  });

  test('do not mix with attributes in the content or on the page', () => {
    const { unmount } = render(
      <MobilePage data-testid="page" data-mark="mine" title="Trips">
        <span data-mark="red pen">Red</span>
        <span data-mark="scrolled">Blue</span>
      </MobilePage>,
    );
    const element = page();

    expect(observer().observed).toHaveLength(2);
    expect(observer().observed).not.toContain(screen.getByText('Red'));
    expect(observer().observed).not.toContain(screen.getByText('Blue'));

    unmount();

    expect(element).toHaveAttribute('data-mark', 'mine');
  });

  test('need no IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    render(<MobilePage title="Trips">Hello</MobilePage>);

    expect(screen.getByText('Hello')).toBeVisible();
  });
});

describe('the box around the page', () => {
  // The page also hears about a new style by itself, a little later.
  const setOverflow = (element: HTMLElement, value: string) =>
    act(async () => {
      element.style.overflow = value;
      fireEvent(window, new Event('resize'));
    });

  test('is found again when the window changes size', async () => {
    render(
      <Box>
        <MobilePage title="Trips" />
      </Box>,
    );

    expect(observer().options.root).toBe(screen.getByTestId('box'));

    await setOverflow(screen.getByTestId('box'), 'visible');

    expect(observer().options.root).toBeNull();
  });

  test('is found when its CSS comes after the page', () => {
    const callbacks = new Map<Element, () => void>();
    class MockResizeObserver {
      constructor(private callback: () => void) {}

      observe(element: Element) {
        callbacks.set(element, this.callback);
      }

      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', MockResizeObserver);
    render(
      <div data-testid="late">
        <MobilePage title="Trips" />
      </div>,
    );

    expect(observer().options.root).toBeNull();

    const late = screen.getByTestId('late');
    // A rule in a stylesheet, so no attribute changes.
    const sheet = document.head.appendChild(document.createElement('style'));
    sheet.textContent = '[data-testid="late"] { overflow: auto }';
    act(() => callbacks.get(late)!());

    expect(observer().options.root).toBe(late);

    sheet.remove();
  });

  test('is found when only its overflow changes', async () => {
    render(
      <div data-testid="late">
        <MobilePage title="Trips" />
      </div>,
    );
    const late = screen.getByTestId('late');

    late.style.overflow = 'auto';
    // The tap does not wait for anything.
    fireEvent.click(screen.getByText('Trips'));

    expect(scrolled).toEqual([late]);

    await waitFor(() => expect(observer().options.root).toBe(late));
  });

  test('is body only when html does not leave the scrolling to it', () => {
    document.body.style.overflow = 'auto';
    const { unmount } = render(<MobilePage title="Trips" />);

    expect(observer().options.root).toBeNull();

    unmount();

    document.documentElement.style.overflow = 'hidden';
    render(<MobilePage title="Trips" />);

    expect(observer().options.root).toBe(document.body);

    document.body.removeAttribute('style');
    document.documentElement.removeAttribute('style');
  });

  test('can be outside a web component', () => {
    render(<Box>{null}</Box>);
    const host = screen
      .getByTestId('box')
      .appendChild(document.createElement('div'));
    const container = host
      .attachShadow({ mode: 'open' })
      .appendChild(document.createElement('div'));
    render(<MobilePage title="Trips" />, { container });

    expect(observer().options.root).toBe(screen.getByTestId('box'));
  });

  test('starts again when the page becomes another element', () => {
    const { rerender } = render(
      <MobilePage data-testid="page" title="Trips" />,
    );
    rerender(<MobilePage as="main" data-testid="page" title="Trips" />);

    observer().move('pageStart', 0);

    expect(screen.getByRole('main')).toHaveAttribute('data-scrolled');
  });
});

describe('the keyboard', () => {
  class Viewport extends EventTarget {
    height = 800;
    offsetTop = 0;
    scale = 1;
  }

  let viewport: Viewport;
  const show = (change: Partial<Viewport>) => {
    Object.assign(viewport, change);
    viewport.dispatchEvent(new Event('resize'));
  };

  const keyboard = () => page().style.getPropertyValue('--MobilePage-keyboard');

  beforeEach(() => {
    viewport = new Viewport();
    vi.stubGlobal('visualViewport', viewport);
    vi.stubGlobal('innerHeight', 800);
  });

  test('moves the toolbar up by what it covers', () => {
    render(<MobilePage data-testid="page" title="Trips" toolbar="Tools" />);

    expect(keyboard()).toBe('0px');

    show({ height: 500 });

    expect(keyboard()).toBe('300px');
    expect(page()).toHaveAttribute('data-keyboard');

    // iOS has moved the window up.
    show({ offsetTop: 100 });

    expect(keyboard()).toBe('200px');

    // A scrollbar or a bit more, pinch zoom and a hidden web view.
    show({ height: 785, offsetTop: 0 });

    expect(keyboard()).toBe('0px');

    show({ height: 775 });

    expect(page()).not.toHaveAttribute('data-keyboard');

    show({ height: 400, scale: 2 });

    expect(keyboard()).toBe('0px');

    show({ height: 0, scale: 1 });

    expect(keyboard()).toBe('0px');
    expect(page()).not.toHaveAttribute('data-keyboard');
  });

  test('ends at the keyboard when iOS has moved the page, which cuts innerHeight', () => {
    render(<MobilePage data-testid="page" title="Trips" toolbar="Tools" />);
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
      800,
    );

    vi.stubGlobal('innerHeight', 700);
    show({ height: 500, offsetTop: 100 });

    expect(keyboard()).toBe('200px');
    expect(page()).toHaveAttribute('data-keyboard');

    // Almost all of it. What is left still covers the toolbar.
    vi.stubGlobal('innerHeight', 530);
    show({ offsetTop: 270 });

    expect(keyboard()).toBe('30px');

    // Moved by all of the keyboard. The home indicator is still behind it.
    vi.stubGlobal('innerHeight', 500);
    show({ offsetTop: 300 });

    expect(keyboard()).toBe('0px');
    expect(page()).toHaveAttribute('data-keyboard');

    vi.stubGlobal('innerHeight', 800);
    show({ height: 800, offsetTop: 0 });

    expect(page()).not.toHaveAttribute('data-keyboard');
  });

  test.each([
    { moved: 0, covered: '396px' },
    { moved: 200, covered: '196px' },
    { moved: 396, covered: '0px' },
  ])(
    'ends at the keyboard on an iPhone, where rects move with the page: $moved',
    ({ moved, covered }) => {
      render(
        <Box>
          <MobilePage data-testid="page" title="Trips" toolbar="Tools" />
        </Box>,
      );
      vi.spyOn(
        screen.getByTestId('box'),
        'getBoundingClientRect',
      ).mockReturnValue(new DOMRect(0, -moved, 402, 874));
      vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
        874,
      );
      vi.stubGlobal('innerHeight', 874 - moved);
      vi.stubGlobal('scrollY', moved);
      Object.assign(viewport, { pageTop: moved });

      show({ height: 478, offsetTop: moved });

      expect(keyboard()).toBe(covered);
      expect(page()).toHaveAttribute('data-keyboard');
    },
  );

  test('has no home indicator when the keyboard makes the window lower', () => {
    vi.stubGlobal('outerHeight', 800);
    vi.stubGlobal(
      'navigator',
      Object.create(navigator, { maxTouchPoints: { value: 5 } }),
    );
    render(<MobilePage data-testid="page" title="Chat" toolbar={<input />} />);
    screen.getByRole('textbox').focus();

    vi.stubGlobal('innerHeight', 500);
    show({ height: 500 });

    expect(keyboard()).toBe('0px');
    expect(page()).toHaveAttribute('data-keyboard');
  });

  test('lets go when the keyboard closed while the page was hidden', () => {
    render(<MobilePage data-testid="page" title="Trips" toolbar="Tools" />);
    show({ height: 500 });

    expect(keyboard()).toBe('300px');

    // iOS sends no event from the viewport for it.
    viewport.height = 800;
    document.dispatchEvent(new Event('visibilitychange'));

    expect(keyboard()).toBe('0px');
    expect(page()).not.toHaveAttribute('data-keyboard');
  });

  test('leaves the page alone in a box that makes room', () => {
    const callbacks: (() => void)[] = [];
    const observed: Element[] = [];
    class MockResizeObserver {
      constructor(callback: () => void) {
        callbacks.push(callback);
      }

      observe(element: Element) {
        observed.push(element);
      }

      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', MockResizeObserver);
    render(
      <Box>
        <MobilePage data-testid="page" title="Trips" toolbar="Tools" />
      </Box>,
    );
    const box = screen.getByTestId('box');
    const place = vi.spyOn(box, 'getBoundingClientRect');
    place.mockReturnValue({ bottom: 800 } as DOMRect);

    expect(observed).toContain(box);

    show({ height: 500 });

    expect(keyboard()).toBe('300px');

    // Like a stack that hears about the keyboard after the page does.
    place.mockReturnValue({ bottom: 500 } as DOMRect);
    act(() => callbacks.forEach((callback) => callback()));

    expect(keyboard()).toBe('0px');
  });

  test('cleans up, and does nothing on a page without a toolbar', () => {
    const { rerender } = render(
      <MobilePage data-testid="page" title="Trips" toolbar="Tools" />,
    );
    show({ height: 500 });

    rerender(<MobilePage data-testid="page" title="Trips" />);

    expect(keyboard()).toBe('');
    expect(page()).not.toHaveAttribute('data-keyboard');

    show({ height: 400 });

    expect(keyboard()).toBe('');
  });

  test('is not there in a browser without visualViewport', () => {
    vi.stubGlobal('visualViewport', undefined);
    vi.stubGlobal('ResizeObserver', undefined);
    const { unmount } = render(
      <MobilePage data-testid="page" title="Chat" scroll="content" />,
    );

    expect(keyboard()).toBe('0px');

    unmount();
  });
});

describe('pull to refresh', () => {
  const pull = (element: Element) => {
    const at = (clientY: number) => ({
      touches: [{ clientX: 50, clientY } as Touch],
    });
    fireEvent.touchStart(element, at(100));
    fireEvent.touchMove(element, at(150));
    fireEvent.touchMove(element, at(250));
    fireEvent.touchEnd(element);
  };

  test('refreshes, and keeps the content when it is turned on', () => {
    const onRefresh = vi.fn();
    const { rerender } = render(<MobilePage title="Trips">Hello</MobilePage>);
    const content = screen.getByText('Hello');
    pull(content);

    rerender(
      <MobilePage title="Trips" onRefresh={onRefresh}>
        Hello
      </MobilePage>,
    );

    expect(screen.getByText('Hello')).toBe(content);
    expect(onRefresh).not.toHaveBeenCalled();

    pull(content);

    expect(onRefresh).toHaveBeenCalledOnce();
  });
});

describe('to the top', () => {
  const smooth = { top: 0, behavior: 'smooth' };

  test('a tap on the title scrolls the window or the box', async () => {
    const { rerender } = render(<MobilePage title="Trips" />);
    await userEvent.click(screen.getByText('Trips'));

    expect(scrollWindow).toHaveBeenCalledExactlyOnceWith(smooth);

    rerender(
      <Box>
        <MobilePage title="Trips" />
      </Box>,
    );
    await userEvent.click(screen.getByText('Trips'));

    expect(scrolled).toEqual([screen.getByTestId('box')]);
  });

  test('a tap on a control in the title is for the control', async () => {
    render(<MobilePage title={<button>Rename</button>} />);

    await userEvent.click(screen.getByRole('button', { name: 'Rename' }));

    expect(scrollWindow).not.toHaveBeenCalled();
  });

  test('a tap on a label in the title is for its control', async () => {
    const onChange = vi.fn();
    render(
      <MobilePage
        title={
          <>
            Trips <Switch onChange={onChange}>Pin</Switch>
          </>
        }
      />,
    );

    await userEvent.click(screen.getByText('Pin'));

    expect(onChange).toHaveBeenCalledOnce();
    expect(screen.getByLabelText('Pin')).toBeChecked();
    expect(scrollWindow).not.toHaveBeenCalled();

    await userEvent.click(screen.getByText('Trips'));

    expect(scrollWindow).toHaveBeenCalledOnce();
  });

  test('a tap in a menu that was opened from the title is for the menu', async () => {
    render(
      <MobilePage
        title={
          <>
            Trips
            {createPortal(<div>Newest first</div>, document.body)}
          </>
        }
        // oxlint-disable-next-line jsx_a11y/click-events-have-key-events, jsx_a11y/no-static-element-interactions
        subtitle={<span onClick={(event) => event.preventDefault()}>12</span>}
      />,
    );

    await userEvent.click(screen.getByText('Newest first'));
    await userEvent.click(screen.getByText('12'));

    expect(scrollWindow).not.toHaveBeenCalled();

    await userEvent.click(screen.getByText('Trips'));

    expect(scrollWindow).toHaveBeenCalledOnce();
  });

  test('is instant with reduced motion', () => {
    render(<MobilePage title="Trips" />);

    vi.mocked(window.matchMedia).withImplementation(
      () => ({ matches: true }) as MediaQueryList,
      () => scrollPageToTop(),
    );

    expect(scrollWindow).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
  });

  test('is instant when the app asks for it', async () => {
    const instant = { top: 0, behavior: 'instant' };
    render(<MobilePage title="Trips" scrollToTopBehavior="instant" />);

    await userEvent.click(screen.getByText('Trips'));

    expect(scrollWindow).toHaveBeenLastCalledWith(instant);

    scrollPageToTop();

    expect(scrollWindow.mock.calls).toEqual([[instant], [instant]]);
  });

  test('does nothing without a page', () => {
    const { unmount } = render(<MobilePage title="Trips" />);
    unmount();

    scrollPageToTop();

    expect(scrollWindow).not.toHaveBeenCalled();
  });

  test('scrolls only the view that shows', () => {
    const view = (key: string) => ({
      key,
      content: <MobilePage data-testid={key} title={key} />,
    });

    const stack = (keys: string[]) => (
      <MobileNavigationStack
        animate={false}
        views={keys.map(view)}
        onBack={() => {}}
      />
    );

    // The CSS of the stack is not here.
    const scroller = (key: string) => {
      const element = screen.getByTestId(key).parentElement!;
      element.style.overflow = 'auto';
      return element;
    };
    const { rerender } = render(stack(['list', 'detail']));
    const list = scroller('list');
    const detail = scroller('detail');
    fireEvent(window, new Event('resize'));

    scrollPageToTop();

    expect(scrolled).toEqual([detail]);

    rerender(stack(['list']));
    scrollPageToTop();

    expect(scrolled).toEqual([detail, list]);
  });

  test('takes the page with focus, or else the last one that shows', async () => {
    render(
      <>
        <div data-testid="first">
          <MobilePage title="List" onBack={() => {}} />
        </div>
        <div data-testid="last" style={{ overflow: 'auto' }}>
          <MobilePage title="Detail" />
        </div>
        <div inert>
          <MobilePage title="Covered" />
        </div>
      </>,
    );

    scrollPageToTop();

    expect(scrolled).toEqual([screen.getByTestId('last')]);

    // The first one becomes a box and renders again, and is still the first.
    await act(async () => {
      screen.getByTestId('first').style.overflow = 'auto';
    });
    scrollPageToTop();

    expect(scrolled[1]).toBe(screen.getByTestId('last'));

    screen.getByRole('button', { name: 'Back' }).focus();
    scrollPageToTop();

    expect(scrolled[2]).toBe(screen.getByTestId('first'));
  });

  test('leaves a page that is hidden or under a native dialog alone', () => {
    render(
      <>
        <MobilePage data-testid="page" title="Trips" />
        <dialog>Sure?</dialog>
      </>,
    );
    const dialog = document.querySelector('dialog')!;
    const matches = vi.spyOn(dialog, 'matches').mockReturnValue(true);
    dialog.setAttribute('open', '');
    scrollPageToTop();

    expect(scrollWindow).not.toHaveBeenCalled();

    // Open, but not modal.
    matches.mockReturnValue(false);
    scrollPageToTop();

    expect(scrollWindow).toHaveBeenCalledOnce();

    page().checkVisibility = () => false;
    scrollPageToTop();

    expect(scrollWindow).toHaveBeenCalledOnce();
  });

  test('leaves a hidden page alone in a browser without checkVisibility', () => {
    expect(document.body.checkVisibility).toBeUndefined();

    render(
      <>
        <div data-testid="shown" style={{ overflow: 'auto' }}>
          <MobilePage title="List" />
        </div>
        <div style={{ overflow: 'auto' }}>
          <MobilePage title="Detail" hidden />
        </div>
      </>,
    );

    scrollPageToTop();

    expect(scrolled).toEqual([screen.getByTestId('shown')]);
  });

  test('scrolls the largest area in a page with scroll="content"', () => {
    const sizes: Record<string, [number, number, number]> = {
      // Shown width and height, and the height of the content.
      small: [100, 50, 400],
      large: [300, 400, 900],
      inner: [500, 500, 900],
      covered: [600, 600, 900],
      behind: [700, 700, 900],
      fits: [900, 900, 900],
    };
    const areas = (
      <MobilePage title="Output" scroll="content">
        {['fits', 'large', 'small'].map((id) => (
          <div key={id} data-testid={id} style={{ overflow: 'auto' }}>
            {id === 'large' && (
              <pre data-testid="inner" style={{ overflow: 'auto' }} />
            )}
          </div>
        ))}
        <div inert>
          <div data-testid="covered" style={{ overflow: 'auto' }} />
        </div>
        <div data-testid="behind" inert style={{ overflow: 'auto' }} />
      </MobilePage>
    );
    render(areas);
    scrollPageToTop();

    expect(scrolled).toEqual([]);

    for (const [id, [width, height, content]] of Object.entries(sizes)) {
      Object.defineProperties(screen.getByTestId(id), {
        clientWidth: { value: width },
        clientHeight: { value: height },
        scrollHeight: { value: content },
      });
    }
    scrollPageToTop();

    expect(scrolled).toEqual([screen.getByTestId('large')]);
  });
});

test('renders on a server', () => {
  const html = renderToString(
    <MobilePage title="Trips" largeTitle toolbar="Tools" onRefresh={() => {}}>
      Hello
    </MobilePage>,
  );

  expect(html).toContain('Hello');
  expect(html.match(/<h1/g)).toHaveLength(1);
});
