import { useSyncExternalStore } from 'react';

import { canUseDOM } from './dom';

// Where the trail is in `history.state`. Routers have their own keys there.
const STATE_KEY = 'dmkStack';
// In the session storage, as that lives as long as `history.state`.
const CHANGES_KEY = 'dmkStackChanges';
// Browsers keep 50 or 100 entries.
const MAX_CHANGES = 100;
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
  /**
   * For `swipeBack` of `MobileNavigationStack`. True with `singleEntry` while
   * the browser has nothing to go back to, so it has no swipe of its own.
   * Optional, so a state that an app makes itself does not need it.
   */
  swipeBack?: boolean;
}

export interface StackHistoryOptions {
  /**
   * The page under one that a link opened, so Back has somewhere to go.
   * Without it, Back goes to the root.
   */
  parent?: (path: string) => string | undefined;
  /**
   * Keep all pages in one entry of the browser's history. Then iOS has no
   * swipe back of its own, and the stack can have it. Use `isIosHomeScreen()`:
   * in a tab and on Android, the browser's Back would leave the app. Does
   * nothing while the browser has an entry before this one. Defaults to false.
   */
  singleEntry?: boolean;
}

export interface StackHistoryOpenOptions {
  /** Show it in place of the top page. The pages below stay. */
  replace?: boolean;
  /**
   * Start a new trail, for a pick in a list that stays beside the pages. The
   * browser's Back still goes to the pages before, but not with `singleEntry`.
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

/** An entry of the browser's history, and the pages it put on the stack. */
interface Step {
  id: string;
  pages: readonly StackHistoryEntry[];
  /**
   * The app opened the first page over the root, in this same entry. Without
   * it, the first page is from a link.
   */
  overRoot?: boolean;
}

/**
 * What is in `history.state`. The last step is the browser's entry itself, and
 * those before it are the ones right before it in the browser, so `back` can
 * go to them. A page that a link opened has its parents in its own step, and
 * with `singleEntry` all pages are in one step.
 */
type Trail = readonly Step[];

/** The pages a step has now. The browser's entries after it have a copy. */
interface Change {
  pages: readonly StackHistoryEntry[];
  overRoot?: boolean;
  /** The steps before it are not under it any more. */
  alone: boolean;
}

const serverState: StackHistoryState = {
  path: '',
  entries: [],
  animate: false,
  swipeBack: false,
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

const isPages = (value: unknown): value is StackHistoryEntry[] =>
  Array.isArray(value) && value.every(isEntry);

function isStep(value: unknown): value is Step {
  const step = value as Step | null;
  return typeof step?.id === 'string' && isPages(step.pages);
}

const pagesOf = (trail: Trail) => trail.flatMap((step) => step.pages);

/** All the pages in the browser's entry that shows. */
function inOneStep(
  trail: Trail,
  pages: readonly StackHistoryEntry[],
): readonly [Step] {
  const [first] = trail;
  const { id } = trail[trail.length - 1];
  return [{ id, pages, overRoot: first.overRoot || !first.pages.length }];
}

// Says if two trails have the same page of the same entry on top.
const markOf = (trail: Trail | null) => {
  const top = trail?.at(-1);
  return top && `${top.id} ${top.pages.at(-1)?.key}`;
};

/** What the Navigation API says, or nothing in a browser without it. */
function readNavigation() {
  try {
    // Without the API, this can be an element or a frame with that name. One
    // from another site throws on each read.
    const { navigation } = window;
    const { length } = navigation.entries();
    const canGoBack: unknown = navigation.canGoBack;
    return typeof canGoBack === 'boolean' ? { length, canGoBack } : undefined;
  } catch {
    return undefined;
  }
}

// Whether the browser has something to go back to, and so a swipe back in iOS.
// True too when we can not know.
function hasEntryBefore() {
  const { length } = window.history;
  if (length === 1) {
    return false;
  }

  // The API leaves out the entries of other sites, like a page to log in, and
  // those of an iframe. They can be before this one.
  const known = readNavigation();
  return known?.length !== length || known.canGoBack;
}

// Anything can be in `history.state`, also from an older version of the app.
function readTrail(): Trail | null {
  const trail = window.history.state?.[STATE_KEY];
  return Array.isArray(trail) && trail.length && trail.every(isStep)
    ? trail
    : null;
}

function readChanges(): Record<string, Change> {
  try {
    const saved: Record<string, Change> = JSON.parse(
      window.sessionStorage.getItem(CHANGES_KEY) ?? '{}',
    );
    return Object.fromEntries(
      Object.entries(saved).filter(([, change]) => isPages(change?.pages)),
    );
  } catch {
    // Blocked, or not ours.
    return {};
  }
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
  singleEntry = false,
}: StackHistoryOptions = {}): StackHistory {
  let trail: Trail = [{ id: '', pages: [] }];
  let state = serverState;
  // The mark of what was in `history.state` when the URL was last read, and
  // null before the first time.
  let seen: string | undefined | null = null;
  // Those this page made, by the id of the step.
  const changes: Record<string, Change> = {};
  // What the listeners know.
  let toldState = state;
  let pendingBack: Promise<void> | undefined;
  const listeners = new Set<() => void>();

  // The pages for one that no page of the app opened.
  function linkTo(path: string) {
    const paths: string[] = [];
    let next: string | undefined = path;

    // Stops if the parents go in a circle.
    while (next && !paths.includes(next)) {
      paths.unshift(next);
      const under: string | undefined = parent?.(next);
      next = under && toHash(under);
    }

    return paths.map(createEntry);
  }

  // Only then can the pages be in this entry alone. With an entry before it,
  // iOS has a swipe back anyway, which must go to the page under this one.
  const isSingle = () => singleEntry && !hasEntryBefore();

  function set(next: Trail, animate: boolean) {
    trail = next;
    state = {
      path: window.location.hash,
      entries: pagesOf(next),
      animate,
      swipeBack: isSingle(),
    };
    seen = markOf(readTrail());
  }

  // Reads the storage again each time, as another page in this tab can have
  // written to it. A step belongs to one page, so ours are the newest.
  const allChanges = () => ({ ...readChanges(), ...changes });

  /** Puts the trail on this entry of the browser, and notes its last step. */
  function write(next: Trail, url?: string) {
    writeTrail(next, url);

    const { id, ...step } = next[next.length - 1];
    const change = { ...step, alone: next.length === 1 };
    const others = Object.entries(allChanges()).filter(
      ([other]) => other !== id,
    );
    changes[id] = change;
    const newest = [...others, [id, change]].slice(-MAX_CHANGES);
    try {
      window.sessionStorage.setItem(
        CHANGES_KEY,
        JSON.stringify(Object.fromEntries(newest)),
      );
    } catch {
      // Full or blocked. It still works until a reload.
    }
  }

  // The user can go back, change a page there and go forward again. Then the
  // steps under this one are not as they were when it was opened, and we can
  // not write to an entry from another one.
  function update(saved: Trail): Trail {
    const known = allChanges();
    let below: Step[] = [];

    for (const step of saved.slice(0, -1)) {
      const change = known[step.id];
      if (change?.alone) {
        below = [];
      }
      const { pages, overRoot } = change ?? step;
      below.push({ id: step.id, pages, overRoot });
    }
    return [...below, saved[saved.length - 1]];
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
      seen !== null &&
      hash === state.path &&
      (!saved || markOf(saved) === seen)
    ) {
      // An iframe or other code can make an entry and keep our URL.
      const swipeBack = isSingle();
      if (swipeBack !== state.swipeBack) {
        state = { ...state, swipeBack };
      }
      return;
    }

    const animate = isOursToSlide();
    const top = saved?.at(-1);
    const page = top?.pages.at(-1);
    if (saved && (page?.path ?? '') === hash) {
      set(update(saved), animate);
      return;
    }

    // Other code can change the hash of this entry and keep the state.
    if (saved && top && page && hash) {
      const pages = [...top.pages.slice(0, -1), createEntry(hash)];
      set(update([...saved.slice(0, -1), { ...top, pages }]), animate);
    } else {
      const id = top?.id ?? createKey();
      set([{ id, pages: linkTo(hash) }], animate);
    }
  }

  // Saves the keys of a page that a link opened, so they are the same after a
  // reload. And the id of this step, so entries after it can be told of a
  // change.
  function save() {
    if (markOf(readTrail()) !== markOf(trail)) {
      write(trail);
      seen = markOf(trail);
    }
  }

  function notify() {
    toldState = state;
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function notifyChange() {
    if (state !== toldState) {
      notify();
    }
  }

  function onNavigate() {
    read();
    save();
    notifyChange();
  }

  // No event tells that an iframe made an entry, so look when a touch starts.
  // Does not save, as the browser can refuse that, and then the stack would
  // keep its swipe.
  function onPointerDown() {
    read();
    notifyChange();
  }

  function subscribe(onChange: () => void) {
    if (!listeners.size) {
      // First, as `parent` or the browser can throw.
      read();
      save();
      toldState = state;
      window.addEventListener('popstate', onNavigate);
      window.addEventListener('hashchange', onNavigate);
      if (singleEntry) {
        // In the capture phase, so React has rendered the new `swipeBack`
        // before the stack gets the touch.
        window.addEventListener('pointerdown', onPointerDown, true);
      }
    }
    listeners.add(onChange);

    return () => {
      listeners.delete(onChange);
      if (!listeners.size) {
        window.removeEventListener('popstate', onNavigate);
        window.removeEventListener('hashchange', onNavigate);
        window.removeEventListener('pointerdown', onPointerDown, true);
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
    const top = trail[trail.length - 1];
    const stays = replace || isSingle();
    const id = stays ? top.id : createKey();
    // With nothing to keep below it, the page is like one from a link.
    const isAlone =
      trail.length === 1 && top.pages.length < (top.overRoot ? 1 : 2);
    let next: Trail;
    if (!hash || reset || (replace && isAlone)) {
      next = [{ id, pages: linkTo(hash) }];
    } else if (replace) {
      const pages = [...top.pages.slice(0, -1), createEntry(hash)];
      next = [...trail.slice(0, -1), { ...top, pages }];
    } else if (stays) {
      next = inOneStep(trail, [...pagesOf(trail), createEntry(hash)]);
    } else {
      next = [...trail, { id, pages: [createEntry(hash)] }];
    }

    const url = withoutHash() + hash;
    if (stays) {
      write(next, url);
    } else {
      save();
      window.history.pushState({ [STATE_KEY]: next }, '', url);
    }
    set(next, true);
    notify();
  }

  async function goBack() {
    // The browser's entry before a page that a link opened is not ours, and
    // with `singleEntry` there is none. And the browser drops its oldest
    // entries when there are many. A browser that is too old to say so stays
    // on the page.
    if (trail.length === 1 || readNavigation()?.canGoBack === false) {
      const pages = pagesOf(trail).slice(0, -1);
      const next = inOneStep(trail, pages);
      write(next, withoutHash() + (pages.at(-1)?.path ?? ''));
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
