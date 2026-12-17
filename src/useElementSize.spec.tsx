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

const size = () => screen.getByRole('status').textContent;

const boxSize = (inlineSize: number, blockSize: number) => [
  { inlineSize, blockSize },
];

beforeEach(() => {
  MockObserver.instances = [];
  MockObserver.unknownBoxes = [];
  renders = 0;
  vi.stubGlobal('ResizeObserver', MockObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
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

  it('uses 1 for a missing devicePixelRatio', () => {
    vi.stubGlobal('devicePixelRatio', 0);
    render(<Probe box="device-pixel-content-box" />);
    last().fireSize(100.4, 50);
    expect(size()).toBe('100x50');
  });

  it('starts again with a new box', () => {
    const { rerender } = render(<Probe />);
    last().fireSize(100, 50);
    const first = last();
    rerender(<Probe box="border-box" />);
    expect(first.disconnected).toBe(true);
    expect(last().observed[0].box).toBe('border-box');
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
