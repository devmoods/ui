import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';

import { MobileNavigationStack } from './MobileNavigationStack';
import {
  createStackHistory,
  type StackHistory,
  type StackHistoryState,
  useStackHistory,
} from './stackHistory';

const parent = (path: string) => path.match(/^(#.+)\/[^/]+$/)?.[1];

const paths = (history: StackHistory) =>
  history.getState().entries.map((entry) => entry.path);

const keys = (history: StackHistory) =>
  history.getState().entries.map((entry) => entry.key);

/** Runs a function and waits until the browser has moved in the history. */
const navigate = (move: () => void) =>
  act(
    () =>
      new Promise<void>((resolve) => {
        window.addEventListener('popstate', () => resolve(), { once: true });
        move();
      }),
  );

// What the browser says about its own slide. jsdom does not say.
function sayBrowserSlid(slid: boolean) {
  Object.defineProperty(PopStateEvent.prototype, 'hasUAVisualTransition', {
    configurable: true,
    value: slid,
  });
}

let stops: (() => void)[] = [];

/** Listens like a component does. */
function listen(history: StackHistory) {
  const onChange = vi.fn();
  stops.push(history.subscribe(onChange));
  return onChange;
}

beforeEach(() => {
  window.history.pushState(null, '', '/app?tab=1');
});

afterEach(() => {
  for (const stop of stops) {
    stop();
  }
  stops = [];
  Reflect.deleteProperty(PopStateEvent.prototype, 'hasUAVisualTransition');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
  vi.useRealTimers();
});

test('opens pages over each other, and keeps the rest of the URL', () => {
  const history = createStackHistory();
  const onChange = listen(history);

  expect(history.getState()).toEqual({
    path: '',
    entries: [],
    animate: false,
    swipeBack: false,
  });

  history.open('#a');
  history.open('#b/æ');

  expect(window.location.pathname + window.location.search).toBe('/app?tab=1');
  expect(window.location.hash).toBe('#b/%C3%A6');
  expect(history.getState().path).toBe('#b/%C3%A6');
  expect(paths(history)).toEqual(['#a', '#b/%C3%A6']);
  expect(history.getState().animate).toBe(true);
  expect(onChange).toHaveBeenCalledTimes(2);
});

test('opening the page that shows does nothing', () => {
  const history = createStackHistory();
  history.open('#å');
  const state = history.getState();
  const { length } = window.history;
  history.open('#å');
  history.open('#å', { replace: true });
  history.open('#å', { reset: true });

  expect(history.getState()).toBe(state);
  expect(window.history).toHaveLength(length);
});

test('a path without # is a hash too, and only # is the root', () => {
  const history = createStackHistory();
  history.open('a');

  expect(paths(history)).toEqual(['#a']);

  history.open('#');

  expect(history.getState()).toMatchObject({ path: '', entries: [] });
  expect(window.location.href).not.toContain('#');
});

test('each visit has its own key, and Back and Forward give it back', async () => {
  const history = createStackHistory();
  listen(history);
  history.open('#a');
  history.open('#b');
  history.open('#a');
  const all = keys(history);

  expect(new Set(all).size).toBe(3);

  await navigate(() => window.history.back());

  expect(keys(history)).toEqual(all.slice(0, 2));

  await navigate(() => window.history.go(-2));

  expect(history.getState()).toMatchObject({ path: '', entries: [] });

  await navigate(() => window.history.go(3));

  expect(keys(history)).toEqual(all);
});

test('a reload keeps the pages and their keys', () => {
  const history = createStackHistory({ parent });
  history.open('#a');
  history.open('#b');

  // A new page load reads the same `history.state`.
  expect(createStackHistory().getState().entries).toEqual(
    history.getState().entries,
  );

  window.history.pushState(null, '', '#x/y');
  const linked = createStackHistory({ parent });
  listen(linked);

  expect(createStackHistory({ parent }).getState().entries).toEqual(
    linked.getState().entries,
  );
});

test('replace changes the top page and keeps those below', async () => {
  const history = createStackHistory();
  listen(history);
  history.open('#a');
  history.open('#b');
  const [first, second] = keys(history);
  const { length } = window.history;

  history.open('#c', { replace: true });

  expect(paths(history)).toEqual(['#a', '#c']);
  expect(keys(history)[0]).toBe(first);
  expect(keys(history)[1]).not.toBe(second);
  expect(window.history).toHaveLength(length);

  await act(() => history.back());

  expect(paths(history)).toEqual(['#a']);
});

test.each([
  ['a link', () => window.history.replaceState(null, '', '#a/b/c')],
  ['reset', (history: StackHistory) => history.open('#a/b/c', { reset: true })],
])(
  'replace after %s keeps the pages below, whatever the parent is',
  async (_, start) => {
    const history = createStackHistory({ parent });
    start(history);
    const below = keys(history).slice(0, 2);
    const { length } = window.history;

    history.open('#edit', { replace: true });

    expect(paths(history)).toEqual(['#a', '#a/b', '#edit']);
    expect(keys(history).slice(0, 2)).toEqual(below);

    history.open('#other/page', { replace: true });

    expect(paths(history)).toEqual(['#a', '#a/b', '#other/page']);

    await history.back();

    expect(window.location.hash).toBe('#a/b');
    expect(keys(history)).toEqual(below);
    expect(window.history).toHaveLength(length);
  },
);

test('replace of a link with nothing below gives the new page its parent', () => {
  window.history.replaceState(null, '', '#a');
  const history = createStackHistory({ parent });

  history.open('#x/y', { replace: true });

  expect(paths(history)).toEqual(['#x', '#x/y']);
});

test('replace at the root does not take Back out of the app', async () => {
  const history = createStackHistory();
  history.open('#a');
  history.open('');
  history.open('#b', { replace: true });

  expect(paths(history)).toEqual(['#b']);

  await history.back();

  expect(history.getState().path).toBe('');
});

test('reset starts a new trail, and the browser goes back to the old one', async () => {
  const history = createStackHistory({ parent });
  listen(history);
  history.open('#a');
  history.open('#b');
  history.open('#x/y', { reset: true });

  expect(paths(history)).toEqual(['#x', '#x/y']);

  await navigate(() => window.history.back());

  expect(paths(history)).toEqual(['#a', '#b']);

  await navigate(() => window.history.forward());
  await act(() => history.back());

  expect(paths(history)).toEqual(['#x']);

  await act(() => history.back());

  expect(history.getState()).toMatchObject({ path: '', entries: [] });
});

test('Back from a link goes to the parent, with the key it had under it', async () => {
  window.history.replaceState({ router: 1 }, '', '#a/b/c');
  const history = createStackHistory({ parent });
  listen(history);
  const all = keys(history);
  const { length } = window.history;

  expect(paths(history)).toEqual(['#a', '#a/b', '#a/b/c']);

  await act(() => history.back());

  expect(window.location.hash).toBe('#a/b');
  expect(keys(history)).toEqual(all.slice(0, 2));
  expect(history.getState().animate).toBe(true);
  expect(window.history).toHaveLength(length);
  expect(window.history.state.router).toBe(1);
});

test('parents that go in a circle stop', () => {
  window.history.replaceState(null, '', '#a');
  const history = createStackHistory({
    parent: (path) => (path === '#a' ? '#b' : '#a'),
  });

  expect(paths(history)).toEqual(['#b', '#a']);
});

test('two fast calls go back once', async () => {
  const history = createStackHistory({ parent });
  listen(history);
  history.open('#a');
  history.open('#b');
  const goBack = vi.spyOn(window.history, 'back');

  await act(() => Promise.all([history.back(), history.back()]));

  expect(goBack).toHaveBeenCalledOnce();
  expect(paths(history)).toEqual(['#a']);

  window.history.replaceState(null, '', '#x/y/z');

  await act(() => Promise.all([history.back(), history.back()]));

  expect(paths(history)).toEqual(['#x', '#x/y']);
});

test('Back called while listeners hear of a Back is the same Back', async () => {
  window.history.replaceState(null, '', '#a/b/c');
  const history = createStackHistory({ parent });
  const inner: Promise<void>[] = [];
  listen(history).mockImplementationOnce(() => inner.push(history.back()));

  const outer = history.back();
  await outer;

  expect(inner).toEqual([outer]);
  expect(inner[0]).toBe(outer);
  expect(window.location.hash).toBe('#a/b');

  await history.back();

  expect(window.location.hash).toBe('#a');
});

test('Back cleans up when the browser throws, and can be tried again', async () => {
  const history = createStackHistory();
  history.open('#a');
  const error = new DOMException('Not allowed', 'SecurityError');
  const added = vi.spyOn(window, 'addEventListener');
  const removed = vi.spyOn(window, 'removeEventListener');
  vi.spyOn(window.history, 'back').mockImplementationOnce(() => {
    throw error;
  });
  vi.useFakeTimers();

  await expect(history.back()).rejects.toBe(error);

  expect(vi.getTimerCount()).toBe(0);
  expect(added).toHaveBeenCalledOnce();
  expect(removed.mock.calls).toEqual(added.mock.calls);

  vi.useRealTimers();
  await history.back();

  expect(history.getState().path).toBe('');
});

test('Back at the root does nothing', async () => {
  const history = createStackHistory();
  const goBack = vi.spyOn(window.history, 'back');
  await history.back();

  expect(goBack).not.toHaveBeenCalled();
});

test('Back gives up when the browser does not move, and can be tried again', async () => {
  const history = createStackHistory();
  history.open('#a');
  vi.useFakeTimers();
  const goBack = vi.spyOn(window.history, 'back').mockReturnValue();
  const settled = vi.fn();

  void history.back().then(settled);
  await vi.advanceTimersByTimeAsync(1499);

  expect(settled).not.toHaveBeenCalled();

  await vi.advanceTimersByTimeAsync(1);

  expect(settled).toHaveBeenCalledOnce();
  expect(history.getState().path).toBe('#a');

  void history.back();

  expect(goBack).toHaveBeenCalledTimes(2);

  await vi.runAllTimersAsync();
});

test('a page opened while Back is on its way opens over the page below', async () => {
  const history = createStackHistory();
  history.open('#a');
  history.open('#b');

  const done = history.back();
  history.open('#c');
  await done;

  await vi.waitFor(() => expect(paths(history)).toEqual(['#a', '#c']));

  await history.back();

  expect(paths(history)).toEqual(['#a']);
});

test('Back works when nothing listens', async () => {
  const history = createStackHistory();
  history.open('#a');
  history.open('#b');
  await history.back();

  expect(paths(history)).toEqual(['#a']);
});

test.each([
  [true, false],
  [false, true],
  // An older browser that does not say.
  [undefined, false],
])(
  'when the browser says it has slid the page: %s, animate is %s',
  async (slid, animate) => {
    const history = createStackHistory();
    const onChange = listen(history);
    history.open('#a');
    history.open('#b');
    onChange.mockClear();
    if (slid !== undefined) {
      sayBrowserSlid(slid);
    }
    await navigate(() => window.history.back());

    expect(paths(history)).toEqual(['#a']);
    expect(history.getState().animate).toBe(animate);
    expect(onChange).toHaveBeenCalledOnce();

    // Our own Back always slides.
    await act(() => history.back());

    expect(history.getState()).toMatchObject({ path: '', animate: true });
  },
);

test('a render before our listener still knows who slides, and all are told', async () => {
  const history = createStackHistory();
  const seen: boolean[] = [];
  const early = () => seen.push(history.getState().animate);
  window.addEventListener('popstate', early);
  stops.push(() => window.removeEventListener('popstate', early));
  const onChange = listen(history);
  history.open('#a');
  onChange.mockClear();
  sayBrowserSlid(false);
  await navigate(() => window.history.back());

  expect(seen).toEqual([true]);
  expect(onChange).toHaveBeenCalledOnce();
});

test('keeps the state of others, and works when they drop ours', () => {
  window.history.replaceState({ router: 'a' }, '', '#a');
  const history = createStackHistory();
  listen(history);
  const [key] = keys(history);

  expect(window.history.state).toMatchObject({ router: 'a' });

  window.history.replaceState({ router: 'b' }, '');

  expect(keys(history)).toEqual([key]);

  // Opening a page saves it again, so Back finds it.
  history.open('#b');

  expect(keys(history)[0]).toBe(key);
});

test('follows a hash that other code sets', async () => {
  const history = createStackHistory({ parent });
  const onChange = listen(history);
  history.open('#a');
  onChange.mockClear();
  // Like a router that keeps the state it finds.
  window.history.replaceState(window.history.state, '', '#c');
  const state = history.getState();

  expect(paths(history)).toEqual(['#c']);
  expect(history.getState()).toBe(state);

  await navigate(() => {
    window.location.hash = '#x/y';
  });

  expect(paths(history)).toEqual(['#x', '#x/y']);
  expect(onChange).toHaveBeenCalled();

  window.history.replaceState(window.history.state, '', '/app');

  expect(history.getState().entries).toEqual([]);
  expect(history.getState()).toBe(history.getState());
});

test.each([
  'text',
  { dmkStack: null },
  { dmkStack: [] },
  { dmkStack: [null] },
  { dmkStack: [{ id: 1, pages: [] }] },
  { dmkStack: [{ id: 'a', pages: 'a' }] },
  { dmkStack: [{ id: 'a', pages: [null] }] },
  { dmkStack: [{ id: 'a', pages: [{ key: 1, path: '#a' }] }] },
])('starts again from a state it can not read: %o', (state) => {
  window.history.replaceState(state, '', '#a');
  const history = createStackHistory();
  listen(history);

  expect(paths(history)).toEqual(['#a']);
  expect(createStackHistory().getState().entries).toEqual(
    history.getState().entries,
  );
});

test('runs the stack: opens from a plain function, and swipes need no more', async () => {
  const user = userEvent.setup();
  const history = createStackHistory({ parent });

  function App() {
    const { path, entries, animate } = useStackHistory(history);
    return (
      <>
        <MobileNavigationStack
          views={[
            { key: 'home', content: 'Home' },
            ...entries.map((entry) => ({
              key: entry.key,
              content: (
                <button type="button" onClick={history.back}>
                  Back from {entry.path}
                </button>
              ),
            })),
          ]}
          animate={animate}
          onBack={history.back}
        />
        <output>{path}</output>
      </>
    );
  }

  // On the server there is no URL, so the root shows until hydration.
  const html = renderToString(<App />);

  expect(html).not.toContain('<button');

  render(<App />);
  act(() => history.open('#a'));
  act(() => history.open('#b'));

  expect(screen.getByRole('status')).toHaveTextContent('#b');

  await user.click(screen.getByRole('button', { name: 'Back from #b' }));

  expect(
    await screen.findByRole('button', { name: 'Back from #a' }),
  ).toBeInTheDocument();
});

test('a new URL has no mark that hides it from the Next.js router', () => {
  window.history.replaceState({ __NA: true, own: 1 }, '', '#a');
  const history = createStackHistory();
  listen(history);

  // The keys were saved, on the same URL.
  expect(window.history.state).toMatchObject({ __NA: true, own: 1 });

  history.open('#b', { replace: true });

  expect(window.history.state).not.toHaveProperty('__NA');
  expect(window.history.state).toMatchObject({ own: 1 });
});

test.each(['the same page load', 'a reload', 'blocked storage'])(
  'Forward has the pages Back goes to, after a change below (%s)',
  async (how) => {
    if (how === 'blocked storage') {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new DOMException('Blocked', 'SecurityError');
      });
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Blocked', 'SecurityError');
      });
    }
    let history = createStackHistory();
    history.open('#a');
    history.open('#b');
    history.open('#c');
    await navigate(() => window.history.go(-2));

    history.open('#x', { replace: true });
    if (how === 'a reload') {
      history = createStackHistory();
    }
    await navigate(() => window.history.go(2));

    expect(paths(history)).toEqual(['#x', '#b', '#c']);

    const all = keys(history);
    await history.back();

    expect(keys(history)).toEqual(all.slice(0, 2));

    await history.back();

    expect(window.location.hash).toBe('#x');
    expect(keys(history)).toEqual(all.slice(0, 1));
  },
);

test('Forward after two Backs from a link shows the pages that are left', async () => {
  window.history.replaceState(null, '', '#a/b/c');
  const history = createStackHistory({ parent });
  history.open('#d');
  await history.back();
  await history.back();

  await navigate(() => window.history.forward());

  expect(paths(history)).toEqual(['#a', '#a/b', '#d']);

  const all = keys(history);
  await history.back();

  expect(window.location.hash).toBe('#a/b');
  expect(keys(history)).toEqual(all.slice(0, 2));
});

test('Forward after a new trail or a new root below has only that under it', async () => {
  const history = createStackHistory({ parent });
  history.open('#a');
  history.open('#b');
  history.open('#c');
  await navigate(() => window.history.go(-1));
  history.open('#x/y', { replace: true, reset: true });

  await navigate(() => window.history.forward());

  expect(paths(history)).toEqual(['#x', '#x/y', '#c']);

  await navigate(() => window.history.go(-3));
  history.open('#root', { replace: true });
  await navigate(() => window.history.forward());

  expect(paths(history)).toEqual(['#root', '#a']);

  await history.back();

  expect(window.location.hash).toBe('#root');
});

test('starts without changes when others wrote in the session storage', () => {
  window.sessionStorage.setItem(
    'dmkStackChanges',
    '{"a":null,"b":{"pages":1}}',
  );
  const history = createStackHistory();
  history.open('#a');
  history.open('#b');

  expect(paths(createStackHistory())).toEqual(['#a', '#b']);
});

test('Back stays in place when the browser has dropped the entry before', async () => {
  const history = createStackHistory();
  history.open('#a');
  history.open('#b');
  history.open('#c');
  const all = keys(history);
  vi.stubGlobal('navigation', { canGoBack: false, entries: () => [] });
  const goBack = vi.spyOn(window.history, 'back');

  await history.back();

  expect(window.location.hash).toBe('#b');
  expect(keys(history)).toEqual(all.slice(0, 2));

  await history.back();
  await history.back();

  expect(history.getState().path).toBe('');
  expect(goBack).not.toHaveBeenCalled();
});

test('a first listener that fails leaves nothing behind, and can be tried again', async () => {
  window.history.replaceState(null, '', '#a/b');
  const failing = vi.fn(parent).mockImplementationOnce(() => {
    throw new Error('No parent');
  });
  const history = createStackHistory({ parent: failing });
  const added = vi.spyOn(window, 'addEventListener');

  expect(() => history.subscribe(vi.fn())).toThrow('No parent');
  expect(added).not.toHaveBeenCalled();

  const onChange = vi.fn();
  const stop = history.subscribe(onChange);

  expect(paths(history)).toEqual(['#a', '#a/b']);

  stop();
  await navigate(() => {
    window.location.hash = '#x';
  });

  expect(onChange).not.toHaveBeenCalled();
});

test('a change below is known also when other code dropped our state there', async () => {
  const history = createStackHistory();
  history.open('#a');
  history.open('#b');
  await history.back();
  window.history.replaceState(null, '');

  history.open('#x', { replace: true });
  await navigate(() => window.history.forward());

  expect(paths(history)).toEqual(['#x', '#b']);
});

test('two pages in one tab keep the changes of each other', async () => {
  const history = createStackHistory();
  history.open('#a');
  history.open('#b');
  await history.back();
  history.open('#x', { replace: true });
  const [, change] = Object.entries<object>(
    JSON.parse(window.sessionStorage.getItem('dmkStackChanges')!),
  ).at(-1)!;

  // Another page, that started before or after this one.
  window.sessionStorage.setItem(
    'dmkStackChanges',
    JSON.stringify({ other: change }),
  );
  await navigate(() => window.history.forward());

  expect(paths(history)).toEqual(['#x', '#b']);

  history.open('#c', { replace: true });

  expect(
    JSON.parse(window.sessionStorage.getItem('dmkStackChanges')!),
  ).toHaveProperty('other', change);

  window.sessionStorage.setItem(
    'dmkStackChanges',
    JSON.stringify({ other: { pages: [], alone: true } }),
  );
  history.open('#d', { replace: true });

  expect(
    JSON.parse(window.sessionStorage.getItem('dmkStackChanges')!).other,
  ).toEqual({ pages: [], alone: true });
});

test('a state from before swipeBack still compiles, and has it off', () => {
  // An app that makes its own state must compile without a cast.
  const state: StackHistoryState = { path: '', entries: [], animate: false };
  const { container } = render(
    <MobileNavigationStack
      views={[
        { key: 'home', content: 'Home' },
        { key: 'a', content: 'A' },
      ]}
      onBack={() => {}}
      swipeBack={state.swipeBack}
    />,
  );

  expect(container.querySelector('[data-swipe-back]')).toBeNull();
});

describe('singleEntry', () => {
  // The entries of the test before are there too, so say that they are not.
  // As in the browser, `length` has all of them, also those after this one.
  function stubEntries({ before = 0, after = 0, unseen = 0 } = {}) {
    const known = before + 1 + after;
    vi.spyOn(History.prototype, 'length', 'get').mockReturnValue(
      known + unseen,
    );
    vi.stubGlobal('navigation', {
      canGoBack: before > 0,
      entries: () => Array.from({ length: known }),
    });
  }

  const create = () => createStackHistory({ parent, singleEntry: true });

  test('opens and closes pages without a new entry in the browser', async () => {
    stubEntries();
    const push = vi.spyOn(window.history, 'pushState');
    const goBack = vi.spyOn(window.history, 'back');
    const history = create();
    const onChange = listen(history);

    expect(history.getState().swipeBack).toBe(true);

    history.open('#a');
    history.open('#b');
    history.open('#c');
    const all = keys(history);

    expect(paths(history)).toEqual(['#a', '#b', '#c']);
    expect(window.location.hash).toBe('#c');
    expect(history.getState()).toMatchObject({
      animate: true,
      swipeBack: true,
    });
    expect(onChange).toHaveBeenCalledTimes(3);

    await history.back();

    expect(window.location.hash).toBe('#b');
    expect(keys(history)).toEqual(all.slice(0, 2));

    // Two fast calls are one Back.
    await Promise.all([history.back(), history.back()]);

    expect(keys(history)).toEqual(all.slice(0, 1));

    await history.back();

    expect(history.getState()).toMatchObject({ path: '', entries: [] });

    await history.back();

    expect(push).not.toHaveBeenCalled();
    expect(goBack).not.toHaveBeenCalled();
  });

  test('works in a browser that does not have the Navigation API', () => {
    stubEntries();
    vi.stubGlobal('navigation', undefined);
    const push = vi.spyOn(window.history, 'pushState');
    const history = create();
    history.open('#a');

    expect(push).not.toHaveBeenCalled();
    expect(history.getState().swipeBack).toBe(true);

    // Then we can not know if the other one is before or after.
    vi.spyOn(History.prototype, 'length', 'get').mockReturnValue(2);
    history.open('#b');

    expect(push).toHaveBeenCalledOnce();
    expect(history.getState().swipeBack).toBe(false);
  });

  test.each([
    ['an element with that id', () => document.createElement('nav')],
    [
      'a frame of another site with that name',
      () =>
        new Proxy(
          {},
          {
            get() {
              throw new DOMException('Blocked a frame', 'SecurityError');
            },
          },
        ),
    ],
    [
      'an API without canGoBack',
      () => ({ entries: () => Array.from({ length: 2 }) }),
    ],
  ])('works when window.navigation is %s', async (_, getNavigation) => {
    stubEntries({ before: 1 });
    vi.stubGlobal('navigation', getNavigation());
    const history = create();
    const { result } = renderHook(() => useStackHistory(history));

    expect(result.current.swipeBack).toBe(false);

    act(() => history.open('#a'));
    act(() => history.open('#b'));

    expect(result.current).toMatchObject({ path: '#b', swipeBack: false });

    await act(() => history.back());

    expect(result.current).toMatchObject({ path: '#a', swipeBack: false });
  });

  test.each([
    ['an entry of an iframe', { unseen: 1 }],
    ['a plain link without the Navigation API', { after: 1 }],
  ])(
    'the swipe stays off after going back over %s',
    async (_, entriesAfterBack) => {
      stubEntries();
      const history = create();
      listen(history);
      history.open('#a');

      stubEntries({ before: 1 });
      await navigate(() => {
        window.location.hash = '#x';
      });
      stubEntries(entriesAfterBack);
      if ('after' in entriesAfterBack) {
        vi.stubGlobal('navigation', undefined);
      }
      await navigate(() => window.history.back());

      expect(history.getState()).toMatchObject({
        path: '#a',
        swipeBack: false,
      });
    },
  );

  test('a reload keeps the pages and their keys', async () => {
    stubEntries();
    const history = create();
    history.open('#a');
    history.open('#b');

    const reloaded = create();

    expect(reloaded.getState().entries).toEqual(history.getState().entries);

    await reloaded.back();

    expect(paths(reloaded)).toEqual(['#a']);
  });

  test('a link has its parents, and opens more over them', async () => {
    stubEntries();
    window.history.replaceState(null, '', '#a/b');
    const history = create();
    listen(history);
    history.open('#c');

    expect(paths(history)).toEqual(['#a', '#a/b', '#c']);

    await history.back();
    await history.back();

    expect(paths(history)).toEqual(['#a']);
  });

  test('reset starts a new trail in the same entry', async () => {
    stubEntries();
    const push = vi.spyOn(window.history, 'pushState');
    const history = create();
    history.open('#a');
    history.open('#b');
    history.open('#x/y', { reset: true });

    expect(paths(history)).toEqual(['#x', '#x/y']);

    history.open('');

    expect(history.getState()).toMatchObject({ path: '', entries: [] });
    expect(window.location.href).not.toContain('#');
    expect(push).not.toHaveBeenCalled();
  });

  test.each([
    ['one entry', true],
    ['an entry for each', false],
  ])('replace gives the same pages with %s', async (_, singleEntry) => {
    stubEntries();
    const history = createStackHistory({ parent, singleEntry });

    // The app opened it over the root, so the root stays under it.
    history.open('#a');
    history.open('#x/y', { replace: true });

    expect(paths(history)).toEqual(['#x/y']);

    history.open('#b');
    history.open('#c/d', { replace: true });

    expect(paths(history)).toEqual(['#x/y', '#c/d']);
  });

  // Another page has been open over it, as that must not change the answer.
  test.each([
    ['a page from a link', '#a'],
    ['the root', ''],
  ])('replace of %s adds the parent', async (_, start) => {
    stubEntries();
    window.history.replaceState(null, '', `/app${start}`);
    const history = create();
    history.open('#b');
    await history.back();

    expect(history.getState().path).toBe(start);

    history.open('#x/y', { replace: true });

    expect(paths(history)).toEqual(['#x', '#x/y']);
  });

  test.each([
    ['a plain link', { before: 1 }],
    ['a page of another site', { unseen: 1 }],
  ])(
    'with an entry before it from %s, it works as in a tab',
    async (_, entries) => {
      stubEntries(entries);
      const push = vi.spyOn(window.history, 'pushState');
      const history = create();
      listen(history);
      history.open('#a');

      expect(history.getState().swipeBack).toBe(false);

      history.open('#b');

      expect(push).toHaveBeenCalledTimes(2);

      await navigate(() => window.history.back());

      expect(paths(history)).toEqual(['#a']);
    },
  );

  test('the next touch turns the swipe off when an iframe made an entry', () => {
    stubEntries();
    const history = create();
    const onChange = vi.fn();
    const stop = history.subscribe(onChange);
    history.open('#a');
    const { entries } = history.getState();
    onChange.mockClear();

    fireEvent.pointerDown(document.body);

    expect(onChange).not.toHaveBeenCalled();

    stubEntries({ unseen: 1 });
    fireEvent.pointerDown(document.body);
    const state = history.getState();

    expect(onChange).toHaveBeenCalledOnce();
    expect(state).toMatchObject({ path: '#a', swipeBack: false });
    expect(state.entries).toBe(entries);
    expect(history.getState()).toBe(state);

    stop();
    stubEntries();
    fireEvent.pointerDown(document.body);

    expect(onChange).toHaveBeenCalledOnce();
  });

  test('the touch turns the swipe off also when the browser refuses to save', () => {
    stubEntries();
    const history = create();
    const told: (boolean | undefined)[] = [];
    stops.push(
      history.subscribe(() => told.push(history.getState().swipeBack)),
    );
    history.open('#a');

    // Other code makes an entry that does not have our state.
    window.history.pushState(null, '');
    stubEntries({ before: 1 });
    const replace = vi
      .spyOn(window.history, 'replaceState')
      .mockImplementation(() => {
        throw new DOMException('Too many calls', 'SecurityError');
      });
    fireEvent.pointerDown(document.body);

    expect(told).toEqual([true, false]);
    expect(replace).not.toHaveBeenCalled();
  });

  test('a page is not opened when the browser refuses, and can be tried again', () => {
    stubEntries();
    const history = create();
    history.open('#a');
    const state = history.getState();
    // Safari does this after 100 calls in 10 seconds.
    const error = new DOMException('Too many calls', 'SecurityError');
    vi.spyOn(window.history, 'replaceState').mockImplementationOnce(() => {
      throw error;
    });

    expect(() => history.open('#b')).toThrow(error);
    expect(history.getState()).toBe(state);

    history.open('#b');

    expect(paths(history)).toEqual(['#a', '#b']);
  });

  test('the swipe is back when the user goes back from a plain link', async () => {
    stubEntries();
    const history = create();
    listen(history);
    history.open('#a');
    history.open('#b');
    const all = keys(history);

    stubEntries({ before: 1 });
    await navigate(() => {
      window.location.hash = '#x';
    });

    expect(paths(history)).toEqual(['#x']);
    expect(history.getState().swipeBack).toBe(false);

    stubEntries({ after: 1 });
    await navigate(() => window.history.back());

    expect(keys(history)).toEqual(all);
    expect(history.getState().swipeBack).toBe(true);

    history.open('#c');
    await navigate(() => window.history.forward());
    await navigate(() => window.history.back());

    expect(paths(history)).toEqual(['#a', '#b', '#c']);
  });

  test('pages with an entry each, from before, still work', async () => {
    const before = createStackHistory({ parent });
    before.open('#a');
    before.open('#b');
    const all = keys(before);

    stubEntries({ before: 2 });
    const history = create();
    listen(history);

    expect(keys(history)).toEqual(all);

    await act(() => history.back());

    expect(keys(history)).toEqual(all.slice(0, 1));

    // The browser has dropped those before this one.
    stubEntries({ after: 1 });
    history.open('#c');
    history.open('#d/e', { replace: true });

    expect(paths(history)).toEqual(['#a', '#d/e']);

    await history.back();
    history.open('#x/y', { replace: true });

    expect(paths(history)).toEqual(['#x/y']);
  });

  test('Back from the oldest entry the browser has kept still has the root', async () => {
    const before = createStackHistory({ parent });
    before.open('#a');
    before.open('#b');

    // Its entries for the root and '#a' are gone.
    stubEntries({ after: 1 });
    const history = create();
    await history.back();

    expect(paths(history)).toEqual(['#a']);

    history.open('#x/y', { replace: true });

    expect(paths(history)).toEqual(['#x/y']);

    await history.back();

    expect(history.getState().path).toBe('');
  });

  test('the root stays under pages in one entry when more entries come', async () => {
    stubEntries();
    const history = create();
    history.open('#a');

    // An iframe made an entry, so the next page gets its own.
    stubEntries({ unseen: 1 });
    history.open('#b');
    const reloaded = create();

    // The browser has dropped the entry of '#a'.
    stubEntries();
    await reloaded.back();
    reloaded.open('#x/y', { replace: true });

    expect(paths(reloaded)).toEqual(['#x/y']);
  });
});
