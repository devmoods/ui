import { useSyncExternalStore } from 'react';

import { canUseDOM } from './dom';

// Where the trail is in `history.state`. Routers have their own keys there.
const STATE_KEY = 'dmkStack';
// A blocked Back never changes the URL.
const BACK_TIMEOUT = 1500;

export interface StackHistoryEntry {
  /** Unique for each visit, and the same after a reload. */
  key: string;
  /** The URL hash with `#`. */
  path: string;
}

export interface StackHistoryState {
  /** The URL hash of the page that shows, with `#`. `''` is the root. */
  path: string;
  /**
   * From the first page over the root to the one that shows. Has all paths,
   * also those the app does not know.
   */
  entries: readonly StackHistoryEntry[];
  /** False when the browser has already moved the page, like with a swipe. */
  animate: boolean;
}

export interface StackHistoryOptions {
  /**
   * The page under one that a link opened, so Back has somewhere to go.
   * Without it, Back goes to the root.
   */
  parent?: (path: string) => string | undefined;
}

export interface StackHistoryOpenOptions {
  /** Show it in place of the top page. The pages below stay. */
  replace?: boolean;
  /**
   * Start a new trail, for a pick in a list that stays beside the pages. The
   * browser's Back still goes to the pages before.
   */
  reset?: boolean;
}

export interface StackHistory {
  /** Opens a page over the one that shows. Does nothing if it shows already. */
  open: (path: string, options?: StackHistoryOpenOptions) => void;
  /**
   * Goes back one page. The promise is done when the URL has changed, so give
   * this to `onBack` of `MobileNavigationStack`.
   */
  back: () => Promise<void>;
  /**
   * The pages now, outside React. The same object until something changes.
   * Only reads: the keys of a page that a link opened are saved for a reload
   * when a component or `subscribe` listens, or when the app opens a page.
   */
  getState: () => StackHistoryState;
  /** Calls the function after each change. Returns a function that stops it. */
  subscribe: (onChange: () => void) => () => void;
}

/** What is in `history.state` for each page. */
interface Trail {
  entries: StackHistoryEntry[];
  /** True when the browser's entry before this one is the page below. */
  pushed: boolean;
}

const serverState: StackHistoryState = {
  path: '',
  entries: [],
  animate: false,
};

// `crypto.randomUUID` is missing on http, like a phone that opens the app
// from a computer on the same network.
const createKey = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2);

const createEntry = (path: string) => ({ key: createKey(), path });

const withoutHash = () => window.location.href.split('#')[0];

// As the browser writes it in `location.hash`, so the two can be compared.
function toHash(path: string) {
  const url = new URL(withoutHash());
  url.hash = path;
  return url.hash;
}

function isEntry(value: unknown): value is StackHistoryEntry {
  const entry = value as StackHistoryEntry | null;
  return typeof entry?.key === 'string' && typeof entry.path === 'string';
}

const topKey = (trail: Trail | null) => trail?.entries.at(-1)?.key;

// Anything can be in `history.state`, also from an older version of the app.
function readTrail(): Trail | null {
  const trail = window.history.state?.[STATE_KEY];
  return Array.isArray(trail?.entries) && trail.entries.every(isEntry)
    ? { entries: trail.entries, pushed: trail.pushed === true }
    : null;
}

// Keeps what others have in the state of this page.
function writeTrail(trail: Trail, url?: string) {
  const { state } = window.history;
  const next = {
    ...(typeof state === 'object' ? state : null),
    [STATE_KEY]: trail,
  };
  if (url !== undefined) {
    // The mark of the Next.js router on its own calls. With it, Next.js does
    // not see the new URL, and writes the old one back later. It adds the mark
    // again itself.
    delete next.__NA;
  }
  window.history.replaceState(next, '', url);
}

/**
 * Keeps the open pages of a `MobileNavigationStack` in the URL hash, so Back,
 * Forward, reload and links work. Make one for the app, outside the
 * components, and read it with `useStackHistory`.
 */
export function createStackHistory({
  parent,
}: StackHistoryOptions = {}): StackHistory {
  let trail: Trail = { entries: [], pushed: false };
  let state = serverState;
  // The key of the page in `history.state` when the URL was last read, and
  // null before the first time.
  let seenKey: string | undefined | null = null;
  // What the listeners know.
  let toldState = state;
  let pendingBack: Promise<void> | undefined;
  const listeners = new Set<() => void>();

  // For a page that no page of the app opened.
  function linkTo(path: string): Trail {
    const paths: string[] = [];
    let next: string | undefined = path;
    // Stops if the parents go in a circle.
    while (next && !paths.includes(next)) {
      paths.unshift(next);
      const under: string | undefined = parent?.(next);
      next = under && toHash(under);
    }

    return { entries: paths.map(createEntry), pushed: false };
  }

  function set(next: Trail, animate: boolean) {
    trail = next;
    state = { path: window.location.hash, entries: next.entries, animate };
    seenKey = topKey(readTrail());
  }

  // Safari and Chrome slide the page themselves when the user swipes in a
  // tab. A browser that does not say so is taken to have done it, unless it was
  // our own `back`. Reads the event from the window, as React can render a
  // waiting update in a popstate event before our listener gets it.
  function isOursToSlide() {
    // oxlint-disable-next-line typescript/no-deprecated
    const event = window.event as PopStateEvent | undefined;
    return !!pendingBack || event?.hasUAVisualTransition === false;
  }

  // Follows the URL, also when other code has changed it. Does not write to
  // the history, as this runs while React renders.
  function read() {
    const { hash } = window.location;
    const saved = readTrail();

    // The same page. Other code can have dropped our part of the state.
    if (
      seenKey !== null &&
      hash === state.path &&
      (!saved || topKey(saved) === seenKey)
    ) {
      return;
    }

    const animate = isOursToSlide();
    if (saved && (saved.entries.at(-1)?.path ?? '') === hash) {
      set(saved, animate);
    } else if (saved?.entries.length && hash) {
      // Other code changed the hash of this page and kept the state.
      const below = saved.entries.slice(0, -1);
      set({ ...saved, entries: [...below, createEntry(hash)] }, animate);
    } else {
      set(linkTo(hash), animate);
    }
  }

  // Saves the keys of a page that a link opened, so they are the same after a
  // reload.
  function save() {
    if (trail.entries.length && topKey(readTrail()) !== topKey(trail)) {
      writeTrail(trail);
      seenKey = topKey(trail);
    }
  }

  function notify() {
    toldState = state;
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function onNavigate() {
    read();
    save();
    if (state !== toldState) {
      notify();
    }
  }

  function subscribe(onChange: () => void) {
    if (!listeners.size) {
      window.addEventListener('popstate', onNavigate);
      window.addEventListener('hashchange', onNavigate);
      read();
      save();
      toldState = state;
    }
    listeners.add(onChange);

    return () => {
      listeners.delete(onChange);
      if (!listeners.size) {
        window.removeEventListener('popstate', onNavigate);
        window.removeEventListener('hashchange', onNavigate);
      }
    };
  }

  function getState() {
    if (!canUseDOM) {
      return serverState;
    }
    read();
    return state;
  }

  function open(path: string, options: StackHistoryOpenOptions = {}) {
    if (!canUseDOM) {
      return;
    }
    // Wait, or the browser goes back from the new page and not from this one.
    if (pendingBack) {
      const openNow = () => open(path, options);
      void pendingBack.then(openNow, openNow);
      return;
    }

    read();
    const hash = toHash(path);
    if (hash === state.path) {
      return;
    }

    const { replace = false, reset = false } = options;
    const below = replace ? trail.entries.slice(0, -1) : trail.entries;
    let next: Trail;
    // With nothing to keep below it, the page is like one from a link.
    if (!hash || reset || (replace && !trail.pushed && !below.length)) {
      next = linkTo(hash);
    } else {
      next = {
        entries: [...below, createEntry(hash)],
        // The browser's entry before this one stays the same.
        pushed: replace ? trail.pushed : true,
      };
    }

    if (replace) {
      writeTrail(next, withoutHash() + hash);
    } else {
      save();
      window.history.pushState({ [STATE_KEY]: next }, '', withoutHash() + hash);
    }
    set(next, true);
    notify();
  }

  async function goBack() {
    // The browser's entry before a page that a link opened is not ours.
    if (!trail.pushed) {
      const entries = trail.entries.slice(0, -1);
      const next = { entries, pushed: false };
      writeTrail(next, withoutHash() + (entries.at(-1)?.path ?? ''));
      set(next, true);
      notify();
      // So a second call right after this one is the same Back.
      await new Promise((resolve) => setTimeout(resolve));
      return;
    }

    let stop = () => {};
    try {
      await new Promise<void>((resolve) => {
        // Without a popstate the page slides back in, and the user can try
        // again.
        const timer = setTimeout(resolve, BACK_TIMEOUT);
        // Read the URL first, also when no component listens.
        const onPopState = () => {
          try {
            onNavigate();
          } finally {
            resolve();
          }
        };
        stop = () => {
          clearTimeout(timer);
          window.removeEventListener('popstate', onPopState);
        };

        window.addEventListener('popstate', onPopState);
        window.history.back();
      });
    } finally {
      stop();
    }
  }

  function back() {
    // Two taps on Back must not go back twice.
    if (pendingBack) {
      return pendingBack;
    }
    if (!getState().path) {
      return Promise.resolve();
    }

    // Set before `goBack` tells the listeners, as they can call `back` too.
    let settle!: (result: Promise<void>) => void;
    pendingBack = new Promise<void>((resolve) => {
      settle = resolve;
    }).finally(() => {
      pendingBack = undefined;
    });
    settle(goBack());
    return pendingBack;
  }

  return { open, back, getState, subscribe };
}

/** The pages of a history, for the `views` of a `MobileNavigationStack`. */
export function useStackHistory(history: StackHistory): StackHistoryState {
  return useSyncExternalStore(
    history.subscribe,
    history.getState,
    () => serverState,
  );
}
