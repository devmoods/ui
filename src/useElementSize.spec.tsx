import { act, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type UseElementSizeOptions, useElementSize } from './useElementSize';

class MockObserver {
  static instances: MockObserver[] = [];
  /** Boxes this browser does not know, like Safari and screen pixels. */
  static unknownBoxes: string[] = [];
  observed: { element: Element; box?: ResizeObserverBoxOptions }[] = [];
  disconnected = false;

  constructor(public callback: ResizeObserverCallback) {
    MockObserver.instances.push(this);
  }

  observe(element: Element, options?: ResizeObserverOptions) {
    if (options?.box && MockObserver.unknownBoxes.includes(options.box)) {
      throw new TypeError(`Unknown box ${options.box}`);
    }
    this.observed.push({ element, box: options?.box });
  }

  unobserve() {}

  disconnect() {
    this.disconnected = true;
  }

  // Calls the callback like the browser, also after a disconnect, to check
  // that the hook ignores late entries.
  fire(...entries: Partial<ResizeObserverEntry>[]) {
    act(() => {
      this.callback(
        entries.map(
          (entry) =>
            ({
              target: this.observed[0]?.element,
              contentRect: { width: 0, height: 0 },
              ...entry,
            }) as ResizeObserverEntry,
        ),
        this as unknown as ResizeObserver,
      );
    });
  }

  fireSize(width: number, height: number) {
    this.fire({ contentRect: { width, height } as DOMRectReadOnly });
  }
}

// A matchMedia that tells which queries are watched, and can say that
// one changed, like when the window moves to another screen.
class MockQuery {
  static all: MockQuery[] = [];
  listeners = new Set<() => void>();
  constructor(public media: string) {
    MockQuery.all.push(this);
  }

  addEventListener(_type: string, listener: () => void) {
    this.listeners.add(listener);
  }

  removeEventListener(_type: string, listener: () => void) {
    this.listeners.delete(listener);
  }

  change() {
    act(() => this.listeners.forEach((listener) => listener()));
  }
}

const watched = () => MockQuery.all.filter((q) => q.listeners.size > 0);

const live = () => MockObserver.instances.filter((o) => !o.disconnected);
const last = () => MockObserver.instances[MockObserver.instances.length - 1];

let renders = 0;

function Probe({
  show = true,
  id = 'a',
  inlineRef = false,
  ...options
}: UseElementSizeOptions & {
  show?: boolean;
  id?: string;
  inlineRef?: boolean;
}) {
  const { ref, width, height } = useElementSize<HTMLDivElement>(options);
  renders++;
  return (
    <>
      <output>{`${width}x${height}`}</output>
      {show && (
        <div
          key={id}
          data-testid={id}
          // A new function each render: React calls it with null and then
          // with the same element again.
          ref={inlineRef ? (node) => ref(node) : ref}
        />
      )}
    </>
  );
}

function SvgProbe({
  outer = false,
  ...options
}: UseElementSizeOptions & { outer?: boolean }) {
  const { ref, width, height } = useElementSize<SVGElement>(options);
  return (
    <>
      <output>{`${width}x${height}`}</output>
      <svg ref={outer ? ref : undefined} style={{ writingMode: 'vertical-rl' }}>
        <rect ref={outer ? undefined : ref} />
      </svg>
    </>
  );
}

const size = () => screen.getByRole('status').textContent;

const boxSize = (inlineSize: number, blockSize: number) => [
  { inlineSize, blockSize },
];

const setupMatchMedia = window.matchMedia;

beforeEach(() => {
  MockObserver.instances = [];
  MockObserver.unknownBoxes = [];
  MockQuery.all = [];
  renders = 0;
  vi.stubGlobal('ResizeObserver', MockObserver);
  // setupTests.ts defines it so vi.stubGlobal can not replace it.
  window.matchMedia = ((media: string) =>
    new MockQuery(media)) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.matchMedia = setupMatchMedia;
});

describe('useElementSize', () => {
  it('follows the size of the content box', () => {
    render(<Probe />);

    expect(size()).toBe('0x0');
    expect(live()).toHaveLength(1);
    expect(last().observed).toEqual([
      { element: screen.getByTestId('a'), box: 'content-box' },
    ]);

    last().fireSize(320.5, 200);

    expect(size()).toBe('320.5x200');

    last().fireSize(100, 50);

    expect(size()).toBe('100x50');
  });

  it('measures in StrictMode, where effects and refs run twice', () => {
    render(
      <StrictMode>
        <Probe />
      </StrictMode>,
    );

    expect(live()).toHaveLength(1);

    last().fireSize(100, 50);

    expect(size()).toBe('100x50');
  });

  it('does not render again for the same size', () => {
    render(<Probe />);
    last().fireSize(100, 50);
    const before = renders;
    last().fireSize(100, 50);

    expect(renders).toBe(before);

    last().fireSize(100, 51);

    expect(renders).toBe(before + 1);
  });

  it('uses the last entry of a batch', () => {
    render(<Probe />);
    last().fire(
      { contentRect: { width: 1, height: 1 } as DOMRectReadOnly },
      { contentRect: { width: 2, height: 3 } as DOMRectReadOnly },
    );

    expect(size()).toBe('2x3');

    last().fire();

    expect(size()).toBe('2x3');
  });

  it('follows the element to 0x0 and back, like with display: none', () => {
    render(<Probe />);
    last().fireSize(100, 50);
    last().fireSize(0, 0);

    expect(size()).toBe('0x0');

    last().fireSize(100, 50);

    expect(size()).toBe('100x50');
  });

  it('measures the border box', () => {
    render(<Probe box="border-box" />);

    expect(last().observed[0].box).toBe('border-box');

    last().fire({
      contentRect: { width: 80, height: 30 } as DOMRectReadOnly,
      borderBoxSize: boxSize(100, 50),
    });

    expect(size()).toBe('100x50');
  });

  it('turns the border box in vertical text', () => {
    render(<Probe box="border-box" />);
    screen.getByTestId('a').style.writingMode = 'vertical-rl';
    last().fire({ borderBoxSize: boxSize(100, 50) });

    expect(size()).toBe('50x100');
  });

  it('reads the single border box size of old Firefox', () => {
    render(<Probe box="border-box" />);
    last().fire({
      borderBoxSize: { inlineSize: 100, blockSize: 50 } as never,
    });

    expect(size()).toBe('100x50');
  });

  it('uses the content box when the browser gives no border box', () => {
    render(<Probe box="border-box" />);
    last().fireSize(80, 30);

    expect(size()).toBe('80x30');
  });

  it('measures the border box of an svg shape as its bounding box', () => {
    render(<SvgProbe box="border-box" />);
    // In vertical text, Chromium and WebKit give a shape's sizes as width
    // and height, and Firefox along the text.
    last().fire({
      contentRect: { width: 80, height: 40 } as DOMRectReadOnly,
      borderBoxSize: boxSize(80, 40),
    });

    expect(size()).toBe('80x40');
  });

  it('turns the border box of the outer svg in vertical text', () => {
    render(<SvgProbe outer box="border-box" />);
    last().fire({
      contentRect: { width: 80, height: 40 } as DOMRectReadOnly,
      borderBoxSize: boxSize(40, 80),
    });

    expect(size()).toBe('80x40');
  });

  it.each([
    ['across', boxSize(160, 80)],
    ['along the text', boxSize(80, 160)],
  ])('fits screen pixels of an svg shape given %s', (_order, pixels) => {
    vi.stubGlobal('devicePixelRatio', 2);
    render(<SvgProbe box="device-pixel-content-box" />);
    last().fire({
      contentRect: { width: 80, height: 40 } as DOMRectReadOnly,
      devicePixelContentBoxSize: pixels,
    });

    expect(size()).toBe('160x80');
  });

  it('measures screen pixels', () => {
    render(<Probe box="device-pixel-content-box" />);

    expect(last().observed[0].box).toBe('device-pixel-content-box');

    last().fire({
      contentRect: { width: 100, height: 50 } as DOMRectReadOnly,
      devicePixelContentBoxSize: boxSize(300, 150),
    });

    expect(size()).toBe('300x150');
  });

  it('scales the content box where screen pixels are missing', () => {
    vi.stubGlobal('devicePixelRatio', 1.5);
    MockObserver.unknownBoxes = ['device-pixel-content-box'];
    render(<Probe box="device-pixel-content-box" />);

    expect(last().observed[0].box).toBe('content-box');

    last().fireSize(100.5, 50);

    expect(size()).toBe('151x75');
  });

  it('follows a new devicePixelRatio where screen pixels are missing', () => {
    vi.stubGlobal('devicePixelRatio', 2);
    MockObserver.unknownBoxes = ['device-pixel-content-box'];
    render(<Probe box="device-pixel-content-box" />);
    // No entry yet: a change has nothing to scale.
    watched()[0].change();

    expect(size()).toBe('0x0');

    last().fireSize(100, 50);

    expect(size()).toBe('200x100');
    expect(watched().map((q) => q.media)).toEqual(['(resolution: 2dppx)']);

    // The window moves to another screen. The CSS box stays the same.
    vi.stubGlobal('devicePixelRatio', 1);
    watched()[0].change();

    expect(size()).toBe('100x50');
    expect(watched().map((q) => q.media)).toEqual(['(resolution: 1dppx)']);

    vi.stubGlobal('devicePixelRatio', 3);
    watched()[0].change();

    expect(size()).toBe('300x150');
  });

  it('stops following devicePixelRatio when disabled or unmounted', () => {
    vi.stubGlobal('devicePixelRatio', 2);
    MockObserver.unknownBoxes = ['device-pixel-content-box'];
    const { rerender, unmount } = render(
      <Probe box="device-pixel-content-box" />,
    );
    last().fireSize(100, 50);
    const query = watched()[0];

    rerender(<Probe box="device-pixel-content-box" enabled={false} />);

    expect(watched()).toHaveLength(0);

    // A change that was already on its way when the hook stopped.
    vi.stubGlobal('devicePixelRatio', 1);
    query.listeners.add(() => {});
    query.change();

    expect(size()).toBe('200x100');

    rerender(<Probe box="device-pixel-content-box" />);

    expect(watched().filter((q) => q !== query)).toHaveLength(1);

    unmount();

    expect(watched().filter((q) => q !== query)).toHaveLength(0);
  });

  it('ignores a ratio change that comes after the cleanup', () => {
    MockObserver.unknownBoxes = ['device-pixel-content-box'];
    const { unmount } = render(<Probe box="device-pixel-content-box" />);
    const query = watched()[0];
    const [listener] = query.listeners;
    unmount();
    act(() => listener());

    expect(watched()).toHaveLength(0);
  });

  it('does not watch devicePixelRatio when the browser has screen pixels', () => {
    render(<Probe box="device-pixel-content-box" />);

    expect(MockQuery.all).toHaveLength(0);
  });

  it('scales screen pixels without matchMedia', () => {
    vi.stubGlobal('devicePixelRatio', 2);
    window.matchMedia = undefined as unknown as typeof window.matchMedia;
    MockObserver.unknownBoxes = ['device-pixel-content-box'];
    render(<Probe box="device-pixel-content-box" />);
    last().fireSize(100, 50);

    expect(size()).toBe('200x100');
  });

  it('uses 1 for a missing devicePixelRatio', () => {
    vi.stubGlobal('devicePixelRatio', 0);
    MockObserver.unknownBoxes = ['device-pixel-content-box'];
    render(<Probe box="device-pixel-content-box" />);

    expect(watched()[0].media).toBe('(resolution: 1dppx)');

    last().fireSize(100.4, 50);

    expect(size()).toBe('100x50');
  });

  it('keeps the last size until a new box is measured', () => {
    const { rerender } = render(<Probe />);
    last().fireSize(100, 50);
    const first = last();
    rerender(<Probe box="border-box" />);

    expect(first.disconnected).toBe(true);
    expect(last().observed[0].box).toBe('border-box');
    // The last size stays until the new box is measured.
    expect(size()).toBe('100x50');

    last().fire({ borderBoxSize: boxSize(110, 60) });

    expect(size()).toBe('110x60');
  });

  it('measures a new element from the start', () => {
    const { rerender } = render(<Probe id="a" />);
    last().fireSize(100, 50);
    const first = last();

    rerender(<Probe id="b" />);

    expect(first.disconnected).toBe(true);
    expect(size()).toBe('0x0');
    expect(last().observed[0].element).toBe(screen.getByTestId('b'));

    last().fireSize(200, 80);

    expect(size()).toBe('200x80');
  });

  it('keeps the size when the same element is attached again', () => {
    const { rerender } = render(<Probe inlineRef />);
    last().fireSize(100, 50);
    rerender(<Probe inlineRef />);

    expect(size()).toBe('100x50');
    expect(MockObserver.instances).toHaveLength(1);
  });

  it('goes back to the first size when the element is removed', () => {
    const { rerender } = render(
      <Probe initialSize={{ width: 1, height: 2 }} />,
    );
    last().fireSize(100, 50);
    rerender(<Probe show={false} initialSize={{ width: 1, height: 2 }} />);

    expect(live()).toHaveLength(0);
    expect(size()).toBe('1x2');
  });

  it('drops the old size of an element swapped while disabled', () => {
    const { rerender } = render(<Probe id="a" />);
    last().fireSize(100, 50);
    rerender(<Probe id="b" enabled={false} />);

    expect(size()).toBe('0x0');

    rerender(<Probe id="b" />);

    expect(size()).toBe('0x0');

    last().fireSize(200, 80);

    expect(size()).toBe('200x80');
  });

  it('does not render again for the same size after enabled again', () => {
    const { rerender } = render(<Probe />);
    last().fireSize(100, 50);
    rerender(<Probe enabled={false} />);
    rerender(<Probe />);
    const before = renders;
    last().fireSize(100, 50);

    expect(renders).toBe(before);

    last().fireSize(120, 50);

    expect(renders).toBe(before + 1);
    expect(size()).toBe('120x50');
  });

  it('does not render again for the same size in a new box', () => {
    const { rerender } = render(<Probe />);
    last().fireSize(100, 50);
    rerender(<Probe box="border-box" />);
    const before = renders;
    last().fire({ borderBoxSize: boxSize(100, 50) });

    expect(renders).toBe(before);
  });

  it('ignores entries after a disconnect', () => {
    const { rerender } = render(<Probe />);
    const first = last();
    rerender(<Probe enabled={false} />);
    first.fireSize(100, 50);

    expect(size()).toBe('0x0');
  });

  it('keeps the last size while disabled, and measures again after', () => {
    const { rerender } = render(<Probe />);
    last().fireSize(100, 50);
    rerender(<Probe enabled={false} />);

    expect(live()).toHaveLength(0);
    expect(size()).toBe('100x50');

    rerender(<Probe />);

    expect(live()).toHaveLength(1);

    last().fireSize(120, 50);

    expect(size()).toBe('120x50');
  });

  it('keeps one observer for an inline initialSize', () => {
    const { rerender } = render(
      <Probe initialSize={{ width: 1, height: 2 }} />,
    );
    rerender(<Probe initialSize={{ width: 1, height: 2 }} />);

    expect(MockObserver.instances).toHaveLength(1);
  });

  it('disconnects on unmount', () => {
    const { unmount } = render(<Probe />);
    unmount();

    expect(live()).toHaveLength(0);
  });

  it('uses initialSize where ResizeObserver is missing', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    render(<Probe initialSize={{ width: 300, height: 150 }} />);

    expect(size()).toBe('300x150');
  });

  it('renders initialSize on the server', () => {
    expect(renderToString(<Probe />)).toContain('0x0');
    expect(
      renderToString(<Probe initialSize={{ width: 300, height: 150 }} />),
    ).toContain('300x150');
    expect(MockObserver.instances).toHaveLength(0);
  });
});
