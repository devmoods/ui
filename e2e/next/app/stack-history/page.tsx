'use client';

import {
  createStackHistory,
  Input,
  isIosHomeScreen,
  ListGroup,
  ListGroupItem,
  MobileNavigationStack,
  useKeyboard,
  useStackHistory,
} from '@devmoods/ui';
import { useRouter } from 'next/navigation';
import { Children, type ComponentProps, useState } from 'react';

// A phone app with its pages in the URL. Every path is a page with the same
// content, and `#item/a/b` is over `#item/a`.
const history = createStackHistory({
  parent: (path) => path.match(/^(#item\/.+)\/[^/]+$/)?.[1],
  singleEntry: isIosHomeScreen(),
});

declare global {
  interface Window {
    // Tests open pages with it, like an app does outside of React.
    stackHistory?: typeof history;
  }
}

if (typeof window !== 'undefined') {
  window.stackHistory = history;
}

/** An `as` that puts an element around each page. */
function Wrapped({ children, ...props }: ComponentProps<'section'>) {
  return (
    <section {...props}>
      {Children.map(children, (child) => (
        <div data-wrap>{child}</div>
      ))}
    </section>
  );
}

function Item({ path }: { path: string }) {
  const [taps, setTaps] = useState(0);
  const { open, height } = useKeyboard();

  return (
    <div
      data-testid={`page ${path}`}
      style={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}
    >
      <button type="button" onClick={() => void history.back()}>
        Back from {path}
      </button>
      <button type="button" onClick={() => setTaps(taps + 1)}>
        Taps {taps}
      </button>
      <div
        data-testid="row"
        data-swipe-row=""
        style={{ height: 50, touchAction: 'pan-y' }}
      >
        Closed row
      </div>
      <div data-swipe-row="open" style={{ height: 50, touchAction: 'pan-y' }}>
        Open row
      </div>
      <ListGroup>
        <ListGroupItem
          actions={[{ id: 'pin', label: 'Pin', onSelect: () => {} }]}
        >
          Message row
        </ListGroupItem>
      </ListGroup>
      <div style={{ height: 50, touchAction: 'pan-y' }}>Chart</div>
      <div style={{ height: 50, overflowX: 'auto' }}>
        <div style={{ width: 900 }}>Carousel</div>
      </div>
      <div style={{ height: 80, overflowY: 'auto' }}>
        <div style={{ height: 300 }}>Scrolls up and down</div>
      </div>
      <p>
        Keyboard {open ? 'open' : 'closed'} {height}
      </p>
      <div style={{ height: 900 }}>Long text</div>
      <Input label="Message" />
      <footer
        style={{
          position: 'sticky',
          bottom: 0,
          paddingBottom: 'var(--safe-area-bottom, 34px)',
        }}
      >
        Footer
      </footer>
    </div>
  );
}

export default function Page() {
  const { path, entries, animate, swipeBack } = useStackHistory(history);
  const [swipeArea, setSwipeArea] = useState<'edge' | 'screen'>('screen');
  const [isWrapped, setIsWrapped] = useState(false);
  const router = useRouter();

  return (
    <main>
      <MobileNavigationStack
        as={isWrapped ? Wrapped : 'div'}
        data-testid="stack"
        views={[
          { key: 'home', content: 'Home' },
          ...entries.map((entry) => ({
            key: entry.key,
            content: <Item path={entry.path} />,
          })),
        ]}
        animate={animate}
        onBack={history.back}
        // Always on, for the tests of the swipe.
        swipeBack
        swipeArea={swipeArea}
        avoidKeyboard
      />
      <button type="button" hidden onClick={() => setSwipeArea('edge')}>
        Swipe from the edge
      </button>
      <button type="button" hidden onClick={() => setIsWrapped(true)}>
        Wrap the pages
      </button>
      <button type="button" hidden onClick={() => router.refresh()}>
        Refresh
      </button>
      <a href="#item/link">Plain link</a>
      <output hidden data-swipe-back={swipeBack}>
        {JSON.stringify({ path, entries: entries.map((entry) => entry.path) })}
      </output>
    </main>
  );
}
