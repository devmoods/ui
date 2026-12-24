import { act, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type UseInViewOptions, useInView } from './useInView';

class MockObserver {
  static instances: MockObserver[] = [];
  elements: Element[] = [];
  disconnected = false;
  thresholds: number[];

  constructor(
    public callback: IntersectionObserverCallback,
    public options: IntersectionObserverInit,
  ) {
    MockObserver.instances.push(this);
    // Like the browser: sorted, and stored as 32-bit floats.
    this.thresholds = [options.threshold ?? 0]
      .flat()
      .map(Math.fround)
      .sort((a, b) => a - b);
  }

  observe(element: Element) {
    this.elements.push(element);
  }

  unobserve() {}

  disconnect() {
    this.disconnected = true;
  }

  takeRecords() {
    return [];
  }

  // Calls the callback like the browser, also after a disconnect, to check
  // that the hook ignores late entries.
  fire(
    isIntersecting: boolean,
    intersectionRatio = isIntersecting ? 1 : 0,
    extra: Partial<IntersectionObserverEntry> = {},
  ) {
    this.fireBatch([{ isIntersecting, intersectionRatio, ...extra }]);
  }

  fireBatch(entries: Partial<IntersectionObserverEntry>[]) {
    act(() => {
      this.callback(
        entries.map(
          (entry) =>
            ({
              target: this.elements[0],
              ...entry,
            }) as IntersectionObserverEntry,
        ),
        this as unknown as IntersectionObserver,
      );
    });
  }
}

const live = () => MockObserver.instances.filter((o) => !o.disconnected);
const last = () => MockObserver.instances[MockObserver.instances.length - 1];

let latestEntry: IntersectionObserverEntry | null = null;

function Probe({
  show = true,
  attach = true,
  id = 'a',
  ...options
}: UseInViewOptions & { show?: boolean; attach?: boolean; id?: string }) {
  const { ref, inView, entry } = useInView<HTMLDivElement>(options);
  latestEntry = entry;
  return (
    <>
      <output>{`${inView} ${entry?.intersectionRatio ?? 'none'}`}</output>
      {show && <div key={id} data-testid={id} ref={attach ? ref : undefined} />}
    </>
  );
}

const state = () => screen.getByRole('status').textContent;

beforeEach(() => {
  MockObserver.instances = [];
  latestEntry = null;
  vi.stubGlobal('IntersectionObserver', MockObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useInView', () => {
  it('follows the element in and out of view', () => {
    render(<Probe />);

    expect(state()).toBe('false none');
    expect(live()).toHaveLength(1);
    expect(last().elements).toEqual([screen.getByTestId('a')]);

    last().fire(true);

    expect(state()).toBe('true 1');

    last().fire(false);

    expect(state()).toBe('false 0');
  });

  it('passes the options to the observer', () => {
    const root = document.createElement('div');
    render(<Probe root={root} rootMargin="200px" threshold={0.5} />);

    expect(last().options).toEqual({
      root,
      rootMargin: '200px',
      threshold: [0.5],
    });
  });

  it('counts as in view only from the threshold', () => {
    render(<Probe threshold={0.5} />);
    last().fire(true, 0.25);

    expect(state()).toBe('false 0.25');

    last().fire(true, 0.5);

    expect(state()).toBe('true 0.5');
  });

  it('counts an element at the edge as in view with threshold 0', () => {
    render(<Probe />);
    last().fire(true, 0);

    expect(state()).toBe('true 0');
  });

  it('keeps one observer for an inline threshold array', () => {
    const { rerender } = render(<Probe threshold={[0, 0.5, 1]} />);
    rerender(<Probe threshold={[0, 0.5, 1]} />);
    rerender(<Probe threshold={[0, 0.5, 1]} />);

    expect(MockObserver.instances).toHaveLength(1);

    // Each step gives a new entry, also when inView stays the same.
    last().fire(true, 0.5);

    expect(state()).toBe('true 0.5');

    last().fire(true, 1);

    expect(state()).toBe('true 1');

    rerender(<Probe threshold={[0, 1]} />);

    expect(MockObserver.instances).toHaveLength(2);
    expect(live()).toEqual([last()]);
    expect(last().options.threshold).toEqual([0, 1]);
  });

  it('gives an empty threshold array the default', () => {
    render(<Probe threshold={[]} />);

    expect(last().options.threshold).toEqual([0]);
  });

  it('starts a new observer when rootMargin changes', () => {
    const { rerender } = render(<Probe rootMargin="0px" />);
    rerender(<Probe rootMargin="100px" />);

    expect(MockObserver.instances).toHaveLength(2);
    expect(live()).toEqual([last()]);
    expect(last().options.rootMargin).toBe('100px');
  });

  it('compares with the threshold as the browser stores it', () => {
    // Math.fround(0.7) is just under 0.7, and so is the browser's ratio.
    render(<Probe threshold={0.7} />);
    last().fire(true, Math.fround(0.7));

    expect(state()).toBe(`true ${Math.fround(0.7)}`);
  });

  it('gives the new entry when rootMargin changes and the ratio does not', () => {
    const { rerender } = render(<Probe rootMargin="0px" />);
    const before = { top: 0 } as DOMRectReadOnly;
    last().fire(true, 1, { rootBounds: before });

    expect(latestEntry?.rootBounds).toBe(before);

    rerender(<Probe rootMargin="100px" />);
    const after = { top: -100 } as DOMRectReadOnly;
    last().fire(true, 1, { rootBounds: after });

    expect(latestEntry?.rootBounds).toBe(after);
  });

  it('takes the last entry of a batch', () => {
    render(<Probe />);
    last().fireBatch([
      { isIntersecting: true, intersectionRatio: 1 },
      { isIntersecting: false, intersectionRatio: 0 },
    ]);

    expect(state()).toBe('false 0');
    expect(live()).toHaveLength(1);
  });

  it('takes the first time in view of a batch with once', () => {
    render(<Probe once />);
    const observer = last();
    observer.fireBatch([
      { isIntersecting: false, intersectionRatio: 0 },
      { isIntersecting: true, intersectionRatio: 1 },
      { isIntersecting: false, intersectionRatio: 0.5 },
    ]);

    expect(state()).toBe('true 1');
    expect(observer.disconnected).toBe(true);
  });

  it('ignores an empty batch', () => {
    render(<Probe />);
    last().fireBatch([]);

    expect(state()).toBe('false none');
  });

  it('watches a new element when once is turned on with it', () => {
    const { rerender } = render(<Probe />);
    last().fire(true);

    expect(state()).toBe('true 1');

    rerender(<Probe once id="b" />);

    expect(state()).toBe('false none');
    expect(live()).toHaveLength(1);
    expect(last().elements).toEqual([screen.getByTestId('b')]);

    last().fire(true);

    expect(state()).toBe('true 1');
    expect(live()).toHaveLength(0);
  });

  it('stops after the first time in view with once', () => {
    const { rerender } = render(<Probe once />);
    last().fire(false);

    expect(state()).toBe('false 0');
    expect(live()).toHaveLength(1);

    const observer = last();
    observer.fire(true);

    expect(state()).toBe('true 1');
    expect(observer.disconnected).toBe(true);

    // A late entry from the browser is ignored.
    observer.fire(false);

    expect(state()).toBe('true 1');

    // Stays done, also for a new element or after it goes away.
    rerender(<Probe once id="b" />);
    rerender(<Probe once show={false} />);

    expect(state()).toBe('true 1');
    expect(MockObserver.instances).toHaveLength(1);
  });

  it('stops watching while disabled and keeps the last value', () => {
    const { rerender } = render(<Probe enabled={false} />);

    expect(MockObserver.instances).toHaveLength(0);

    rerender(<Probe />);
    last().fire(true);
    rerender(<Probe enabled={false} />);

    expect(live()).toHaveLength(0);
    expect(state()).toBe('true 1');

    rerender(<Probe />);

    expect(live()).toHaveLength(1);
  });

  it('watches a new element and forgets the old one', () => {
    const { rerender } = render(<Probe />);
    last().fire(true);
    const first = last();

    rerender(<Probe id="b" />);

    expect(first.disconnected).toBe(true);
    expect(live()).toHaveLength(1);
    expect(last().elements).toEqual([screen.getByTestId('b')]);
    // Not measured yet, so not the old element's value.
    expect(state()).toBe('false none');

    // A late entry for the old element does not count.
    first.fire(true);

    expect(state()).toBe('false none');

    last().fire(true);

    expect(state()).toBe('true 1');
  });

  it('goes back to initialInView when the element goes away', () => {
    const { rerender } = render(<Probe initialInView />);
    last().fire(false);

    expect(state()).toBe('false 0');

    rerender(<Probe initialInView show={false} />);

    expect(live()).toHaveLength(0);
    expect(state()).toBe('true none');

    rerender(<Probe initialInView />);

    expect(live()).toHaveLength(1);
    expect(state()).toBe('true none');
  });

  it('forgets the measure when the ref is taken off and put back', () => {
    const { rerender } = render(<Probe />);
    const node = screen.getByTestId('a');
    last().fire(true);

    expect(state()).toBe('true 1');

    rerender(<Probe attach={false} />);

    expect(state()).toBe('false none');
    expect(latestEntry).toBeNull();

    // The same node, but it may have scrolled away while not watched.
    rerender(<Probe />);

    expect(state()).toBe('false none');
    expect(last().elements).toEqual([node]);

    last().fire(false);

    expect(state()).toBe('false 0');
  });

  it('keeps the measure when an inline ref re-runs with the same element', () => {
    function InlineRefProbe({ tick }: { tick: number }) {
      const { ref, inView, entry } = useInView<HTMLDivElement>();
      return (
        <>
          <output>{`${inView} ${entry?.intersectionRatio ?? 'none'} ${tick}`}</output>
          <div
            data-testid="a"
            ref={(node) => {
              ref(node);
            }}
          />
        </>
      );
    }

    const { rerender } = render(<InlineRefProbe tick={0} />);
    last().fire(true);

    expect(state()).toBe('true 1 0');

    rerender(<InlineRefProbe tick={1} />);

    expect(state()).toBe('true 1 1');
    expect(live()).toHaveLength(1);
  });

  it('gives each item its own value when the caller is keyed by item', () => {
    // The pattern from llms.txt: key the component that calls useInView,
    // so a new item does not start with the old item's value.
    const seen: string[] = [];
    function Item({ id }: { id: string }) {
      const { ref, inView } = useInView<HTMLDivElement>({ once: true });
      useEffect(() => {
        if (inView) {
          seen.push(id);
        }
      }, [id, inView]);
      return <div data-testid={id} ref={ref} />;
    }

    const { rerender } = render(<Item key="a" id="a" />);
    last().fire(true);

    expect(seen).toEqual(['a']);

    rerender(<Item key="b" id="b" />);

    expect(seen).toEqual(['a']);

    last().fire(true);

    expect(seen).toEqual(['a', 'b']);
  });

  it('disconnects on unmount', () => {
    const { unmount } = render(<Probe />);
    unmount();

    expect(live()).toHaveLength(0);
  });

  it('keeps initialInView without IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const { rerender } = render(<Probe />);

    expect(state()).toBe('false none');

    rerender(<Probe initialInView />);

    expect(state()).toBe('true none');
  });

  it('renders initialInView on the server', () => {
    expect(renderToString(<Probe />)).toContain('false none');
    expect(renderToString(<Probe initialInView />)).toContain('true none');
    expect(MockObserver.instances).toHaveLength(0);
  });

  it('starts with initialInView in the browser before the first entry', () => {
    render(<Probe initialInView />);

    expect(state()).toBe('true none');

    last().fire(false);

    expect(state()).toBe('false 0');
  });
});
